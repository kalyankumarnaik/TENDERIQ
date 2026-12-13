import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import * as crypto from 'crypto';
import { authenticator } from 'otplib';
import { UserRoleCode } from '@tenderiq/database';
import { slugify } from '@tenderiq/utils';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';
import { IntegrationsService } from '../../common/integrations.module';
import { decryptField, encryptField, sha256Hex } from '../../common/crypto.util';
import { resolveRuntimeSecret } from '../../common/runtime-secrets';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly audit: AuditService,
    private readonly integrations: IntegrationsService,
  ) {}

  private get accessSecret() {
    return resolveRuntimeSecret('JWT_ACCESS_SECRET');
  }

  private get refreshSecret() {
    return resolveRuntimeSecret('JWT_REFRESH_SECRET');
  }

  async register(
    input: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
      organizationName?: string;
    },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const existing = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await argon2.hash(input.password);
    const verifyToken = crypto.randomBytes(24).toString('hex');
    const verifyHash = sha256Hex(verifyToken);

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          passwordHash,
          role: input.organizationName
            ? UserRoleCode.ORG_ADMIN
            : UserRoleCode.REGISTERED_BUSINESS,
          emailVerifyTokenHash: verifyHash,
          emailVerifyExpiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
          profile: {
            create: {
              fullName: input.fullName,
              phone: input.phone,
            },
          },
          notificationPreferences: {
            create: {},
          },
        },
        include: { profile: true },
      });

      let organization = null;
      if (input.organizationName) {
        const baseSlug = slugify(input.organizationName) || 'org';
        const slug = `${baseSlug}-${crypto.randomBytes(3).toString('hex')}`;
        organization = await tx.organization.create({
          data: {
            name: input.organizationName,
            slug,
            members: {
              create: {
                userId: user.id,
                role: UserRoleCode.ORG_ADMIN,
              },
            },
          },
        });
      }

      return { user, organization };
    });

    const verifyUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/verify-email?token=${verifyToken}`;
    await this.integrations.email.send({
      to: input.email,
      subject: 'Verify your TenderIQ account',
      text: `Welcome to TenderIQ, ${input.fullName}. Verify your email: ${verifyUrl}`,
    });

    await this.audit.log({
      actorId: result.user.id,
      organizationId: result.organization?.id,
      action: 'AUTH_REGISTER',
      resourceType: 'User',
      resourceId: result.user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    const tokens = await this.issueSessionTokens(
      result.user.id,
      result.user.email,
      result.user.role,
      result.organization?.id,
      meta,
    );

    return {
      user: {
        id: result.user.id,
        email: result.user.email,
        role: result.user.role,
        isEmailVerified: result.user.isEmailVerified,
        fullName: result.user.profile?.fullName,
        organizationId: result.organization?.id ?? null,
      },
      ...tokens,
    };
  }

  async login(
    input: { email: string; password: string; totpCode?: string },
    meta: { ipAddress?: string; userAgent?: string },
  ) {
    const user = await this.prisma.user.findUnique({
      where: { email: input.email },
      include: {
        profile: true,
        memberships: { where: { isActive: true }, take: 1, orderBy: { joinedAt: 'asc' } },
      },
    });

    if (!user || !user.passwordHash || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await argon2.verify(user.passwordHash, input.password);
    if (!valid) {
      await this.audit.log({
        actorId: user.id,
        action: 'AUTH_LOGIN_FAILED',
        resourceType: 'User',
        resourceId: user.id,
        ipAddress: meta.ipAddress,
      });
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.twoFactorEnabled) {
      if (!input.totpCode) {
        return { requiresTwoFactor: true };
      }
      if (!user.twoFactorSecretEnc) {
        throw new UnauthorizedException('2FA configuration error');
      }
      const secret = decryptField(user.twoFactorSecretEnc);
      const isTotpValid = authenticator.verify({ token: input.totpCode, secret });
      if (!isTotpValid) {
        throw new UnauthorizedException('Invalid two-factor authentication code');
      }
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    const orgId = user.memberships[0]?.organizationId;
    const tokens = await this.issueSessionTokens(user.id, user.email, user.role, orgId, meta);

    await this.audit.log({
      actorId: user.id,
      organizationId: orgId,
      action: 'AUTH_LOGIN',
      resourceType: 'User',
      resourceId: user.id,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    });

    return {
      requiresTwoFactor: false,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
        isEmailVerified: user.isEmailVerified,
        twoFactorEnabled: user.twoFactorEnabled,
        fullName: user.profile?.fullName,
        organizationId: orgId ?? null,
      },
      ...tokens,
    };
  }

  async refreshTokens(refreshToken: string, meta: { ipAddress?: string; userAgent?: string }) {
    if (!refreshToken) {
      throw new UnauthorizedException('Refresh token required');
    }
    const tokenHash = sha256Hex(refreshToken);
    const session = await this.prisma.session.findUnique({
      where: { refreshTokenHash: tokenHash },
      include: {
        user: {
          include: {
            memberships: { where: { isActive: true }, take: 1, orderBy: { joinedAt: 'asc' } },
          },
        },
      },
    });

    if (!session) {
      throw new UnauthorizedException('Invalid refresh session');
    }

    // Reuse detection: if token was already revoked, invalidate entire token family
    if (session.revokedAt) {
      await this.prisma.session.updateMany({
        where: { familyId: session.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      await this.audit.log({
        actorId: session.userId,
        action: 'AUTH_REFRESH_REUSE_DETECTED',
        resourceType: 'Session',
        resourceId: session.id,
        ipAddress: meta.ipAddress,
      });
      throw new UnauthorizedException('Session compromised; please sign in again');
    }

    if (session.expiresAt < new Date() || !session.user.isActive || session.user.deletedAt) {
      throw new UnauthorizedException('Refresh session expired');
    }

    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    const orgId = session.user.memberships[0]?.organizationId;
    return this.issueSessionTokens(
      session.user.id,
      session.user.email,
      session.user.role,
      orgId,
      meta,
      session.familyId,
    );
  }

  async logout(refreshToken?: string, userId?: string) {
    if (refreshToken) {
      await this.prisma.session.updateMany({
        where: { refreshTokenHash: sha256Hex(refreshToken) },
        data: { revokedAt: new Date() },
      });
    }
    if (userId) {
      await this.audit.log({
        actorId: userId,
        action: 'AUTH_LOGOUT',
        resourceType: 'User',
        resourceId: userId,
      });
    }
    return { loggedOut: true };
  }

  async verifyEmail(token: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        emailVerifyTokenHash: sha256Hex(token),
        emailVerifyExpiresAt: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired verification token');
    }
    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        isEmailVerified: true,
        emailVerifyTokenHash: null,
        emailVerifyExpiresAt: null,
      },
    });
    return { verified: true };
  }

  async requestPasswordReset(email: string) {
    const user = await this.prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (user && user.isActive && !user.deletedAt) {
      const resetToken = crypto.randomBytes(24).toString('hex');
      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordResetTokenHash: sha256Hex(resetToken),
          passwordResetExpiresAt: new Date(Date.now() + 60 * 60 * 1000),
        },
      });
      const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${resetToken}`;
      await this.integrations.email.send({
        to: user.email,
        subject: 'TenderIQ Password Reset',
        text: `Reset your password (valid for 1 hour): ${resetUrl}`,
      });
    }
    return { message: 'If an account matches this email, a reset link has been sent.' };
  }

  async resetPassword(token: string, newPassword: string) {
    const user = await this.prisma.user.findFirst({
      where: {
        passwordResetTokenHash: sha256Hex(token),
        passwordResetExpiresAt: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired password reset token');
    }
    const passwordHash = await argon2.hash(newPassword);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordResetTokenHash: null,
          passwordResetExpiresAt: null,
        },
      }),
      this.prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    return { reset: true };
  }

  async setupTwoFactor(userId: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const secret = authenticator.generateSecret();
    const otpauthUrl = authenticator.keyuri(user.email, 'TenderIQ', secret);
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorSecretEnc: encryptField(secret) },
    });
    return { secret, otpauthUrl };
  }

  async enableTwoFactor(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.twoFactorSecretEnc) {
      throw new BadRequestException('Initialize 2FA setup first');
    }
    const secret = decryptField(user.twoFactorSecretEnc);
    if (!authenticator.verify({ token: code, secret })) {
      throw new BadRequestException('Invalid verification code');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: true },
    });
    await this.audit.log({
      actorId: userId,
      action: 'AUTH_2FA_ENABLED',
      resourceType: 'User',
      resourceId: userId,
    });
    return { twoFactorEnabled: true };
  }

  async disableTwoFactor(userId: string, code: string) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!user.twoFactorEnabled || !user.twoFactorSecretEnc) {
      return { twoFactorEnabled: false };
    }
    const secret = decryptField(user.twoFactorSecretEnc);
    if (!authenticator.verify({ token: code, secret })) {
      throw new BadRequestException('Invalid 2FA code');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { twoFactorEnabled: false, twoFactorSecretEnc: null },
    });
    return { twoFactorEnabled: false };
  }

  async listSessions(userId: string) {
    return this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async revokeSession(userId: string, sessionId: string) {
    const session = await this.prisma.session.findFirst({
      where: { id: sessionId, userId },
    });
    if (!session) throw new NotFoundException('Session not found');
    await this.prisma.session.update({
      where: { id: sessionId },
      data: { revokedAt: new Date() },
    });
    return { revoked: true };
  }

  async getMe(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        isEmailVerified: true,
        twoFactorEnabled: true,
        lastLoginAt: true,
        createdAt: true,
        profile: true,
        memberships: {
          where: { isActive: true },
          include: {
            organization: {
              include: { businessProfile: true },
            },
          },
        },
      },
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

  async exportMyData(userId: string) {
    const data = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        isEmailVerified: true,
        createdAt: true,
        profile: true,
        savedTenders: { include: { tender: { select: { id: true, referenceNumber: true, title: true } } } },
        savedSearches: true,
        memberships: { include: { organization: { select: { id: true, name: true, slug: true } } } },
      },
    });
    return { exportedAt: new Date().toISOString(), user: data };
  }

  async deleteAccount(userId: string) {
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { isActive: false, deletedAt: new Date() },
      }),
      this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);
    await this.audit.log({
      actorId: userId,
      action: 'AUTH_ACCOUNT_DELETED',
      resourceType: 'User',
      resourceId: userId,
    });
    return { deleted: true };
  }

  getGoogleOAuthStatus() {
    const configured = Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
    return {
      configured,
      authorizationUrl: configured
        ? `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(
            process.env.GOOGLE_CLIENT_ID!,
          )}&redirect_uri=${encodeURIComponent(
            process.env.GOOGLE_CALLBACK_URL || 'http://localhost:4000/api/v1/auth/google/callback',
          )}&response_type=code&scope=openid%20email%20profile`
        : null,
    };
  }

  private async issueSessionTokens(
    userId: string,
    email: string,
    role: UserRoleCode,
    orgId: string | undefined,
    meta: { ipAddress?: string; userAgent?: string },
    existingFamilyId?: string,
  ) {
    const expiresInSeconds = Number(process.env.JWT_ACCESS_EXPIRES_SECONDS || 900);
    const accessToken = await this.jwtService.signAsync(
      { sub: userId, email, role, orgId },
      { secret: this.accessSecret, expiresIn: expiresInSeconds },
    );

    const refreshToken = crypto.randomBytes(40).toString('base64url');
    const familyId = existingFamilyId || crypto.randomUUID();

    await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: sha256Hex(refreshToken),
        familyId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });

    return { accessToken, refreshToken, expiresIn: 900 };
  }
}
