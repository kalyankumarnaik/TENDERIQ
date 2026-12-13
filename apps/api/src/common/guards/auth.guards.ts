import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { UserRoleCode } from '@tenderiq/database';
import { AuthUser, IS_PUBLIC_KEY, ROLES_KEY } from '../decorators';
import { PrismaService } from '../prisma.module';
import { resolveRuntimeSecret } from '../runtime-secrets';

/**
 * Enforces JWT bearer authentication and verifies active organization membership
 * when `x-organization-id` or an organization claim is present in the token.
 */
@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwtService: JwtService,
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);

    const request = context.switchToHttp().getRequest();
    const token = this.extractToken(request);

    if (!token) {
      if (isPublic) return true;
      throw new UnauthorizedException('Authentication required');
    }

    try {
      const payload = await this.jwtService.verifyAsync<{
        sub: string;
        email: string;
        role: UserRoleCode;
        orgId?: string;
      }>(token, {
        secret: resolveRuntimeSecret('JWT_ACCESS_SECRET'),
      });

      const requestedOrgId = (request.headers['x-organization-id'] as string | undefined) || payload.orgId;
      let verifiedOrgId: string | undefined;
      let orgRole: UserRoleCode | undefined;

      if (requestedOrgId) {
        const membership = await this.prisma.organizationMember.findUnique({
          where: {
            organizationId_userId: {
              organizationId: requestedOrgId,
              userId: payload.sub,
            },
          },
        });
        if (!membership || !membership.isActive) {
          throw new ForbiddenException('Access denied for requested organization');
        }
        verifiedOrgId = membership.organizationId;
        orgRole = membership.role;
      } else {
        const firstMembership = await this.prisma.organizationMember.findFirst({
          where: { userId: payload.sub, isActive: true },
          orderBy: { joinedAt: 'asc' },
        });
        if (firstMembership) {
          verifiedOrgId = firstMembership.organizationId;
          orgRole = firstMembership.role;
        }
      }

      const authUser: AuthUser = {
        userId: payload.sub,
        email: payload.email,
        role: payload.role,
        organizationId: verifiedOrgId,
        orgRole,
      };
      request.user = authUser;
      return true;
    } catch (err) {
      if (err instanceof ForbiddenException) throw err;
      if (isPublic) return true;
      throw new UnauthorizedException('Invalid or expired access token');
    }
  }

  private extractToken(request: { headers: Record<string, string | string[] | undefined>; cookies?: Record<string, string> }): string | undefined {
    const authHeader = request.headers['authorization'];
    if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
      return authHeader.slice(7);
    }
    if (request.cookies?.access_token) {
      return request.cookies.access_token;
    }
    return undefined;
  }
}

/**
 * Enforces role-based access control using `@Roles(...)` handler/class metadata.
 */
@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRoleCode[]>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }
    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user) {
      throw new UnauthorizedException('Authentication required');
    }
    if (user.role === UserRoleCode.SUPER_ADMIN) {
      return true;
    }
    const effectiveRoles = [user.role, ...(user.orgRole ? [user.orgRole] : [])];
    const hasRole = requiredRoles.some((role) => effectiveRoles.includes(role));
    if (!hasRole) {
      throw new ForbiddenException('Insufficient permissions for this action');
    }
    return true;
  }
}

/**
 * Requires an active organization workspace on the authenticated request context.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user?.organizationId) {
      throw new ForbiddenException('Active organization workspace is required');
    }
    return true;
  }
}
