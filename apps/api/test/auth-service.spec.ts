import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { UserRoleCode } from '@tenderiq/database';
import { AuthService } from '../src/modules/auth/auth.service';
import { sha256Hex } from '../src/common/crypto.util';

describe('AuthService Security & Token Rotation', () => {
  const makeService = (prismaOverrides: Record<string, any> = {}) => {
    const prisma: any = {
      user: { findUnique: jest.fn(), update: jest.fn() },
      session: { create: jest.fn(), findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
      ...prismaOverrides,
    };
    const jwt = { signAsync: jest.fn().mockResolvedValue('jwt-token') } as unknown as JwtService;
    const audit: any = { log: jest.fn() };
    const integrations: any = { email: { send: jest.fn() } };
    return { service: new AuthService(prisma, jwt, audit, integrations), prisma, audit };
  };

  it('prevents duplicate registration for an existing email', async () => {
    const { service, prisma } = makeService();
    prisma.user.findUnique.mockResolvedValue({ id: 'u1', email: 'dup@test.com' });

    await expect(
      service.register({ email: 'dup@test.com', password: 'Password1', fullName: 'Test' }, {}),
    ).rejects.toThrow(ConflictException);
  });

  it('revokes entire token family when revoked refresh token is reused', async () => {
    const { service, prisma, audit } = makeService();
    const reusedToken = 'reused-refresh-token';
    prisma.session.findUnique.mockResolvedValue({
      id: 'sess-1',
      userId: 'u1',
      familyId: 'fam-99',
      refreshTokenHash: sha256Hex(reusedToken),
      revokedAt: new Date(Date.now() - 60000),
      expiresAt: new Date(Date.now() + 86400000),
      user: { id: 'u1', email: 'a@b.com', role: UserRoleCode.ORG_ADMIN, isActive: true, memberships: [] },
    });

    await expect(service.refreshTokens(reusedToken, { ipAddress: '127.0.0.1' })).rejects.toThrow(
      UnauthorizedException,
    );
    expect(prisma.session.updateMany).toHaveBeenCalledWith({
      where: { familyId: 'fam-99', revokedAt: null },
      data: { revokedAt: expect.any(Date) },
    });
    expect(audit.log).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'AUTH_REFRESH_REUSE_DETECTED' }),
    );
  });
});
