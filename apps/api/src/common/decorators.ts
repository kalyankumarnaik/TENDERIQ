import { createParamDecorator, ExecutionContext, SetMetadata } from '@nestjs/common';
import { UserRoleCode } from '@tenderiq/database';

export const IS_PUBLIC_KEY = 'isPublic';
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRoleCode[]) => SetMetadata(ROLES_KEY, roles);

export interface AuthUser {
  userId: string;
  email: string;
  role: UserRoleCode;
  organizationId?: string;
  orgRole?: UserRoleCode;
}

export const CurrentUser = createParamDecorator(
  (data: keyof AuthUser | undefined, ctx: ExecutionContext): AuthUser | string | undefined => {
    const request = ctx.switchToHttp().getRequest();
    const user = request.user as AuthUser | undefined;
    if (!user) return undefined;
    return data ? user[data] : user;
  },
);
