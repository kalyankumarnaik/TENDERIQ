import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UserRoleCode } from '@tenderiq/database';
import { RolesGuard } from '../src/common/guards/auth.guards';

describe('RolesGuard RBAC Enforcement', () => {
  const makeContext = (user: unknown) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ user }) }),
    }) as any;

  it('allows access when no @Roles metadata is set', () => {
    const reflector = { getAllAndOverride: jest.fn().mockReturnValue(undefined) } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(makeContext({ userId: 'u1', role: UserRoleCode.REGISTERED_BUSINESS }))).toBe(true);
  });

  it('throws UnauthorizedException when user is missing', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRoleCode.PLATFORM_ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(() => guard.canActivate(makeContext(undefined))).toThrow(UnauthorizedException);
  });

  it('blocks non-admin user from PLATFORM_ADMIN route', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRoleCode.PLATFORM_ADMIN, UserRoleCode.SUPER_ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(() =>
      guard.canActivate(makeContext({ userId: 'u1', role: UserRoleCode.ORG_MEMBER, orgRole: UserRoleCode.ORG_MEMBER })),
    ).toThrow(ForbiddenException);
  });

  it('grants SUPER_ADMIN access and honors orgRole', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue([UserRoleCode.ORG_ADMIN]),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);
    expect(guard.canActivate(makeContext({ userId: 'sa', role: UserRoleCode.SUPER_ADMIN }))).toBe(true);
    expect(
      guard.canActivate(
        makeContext({ userId: 'u2', role: UserRoleCode.REGISTERED_BUSINESS, orgRole: UserRoleCode.ORG_ADMIN }),
      ),
    ).toBe(true);
  });
});
