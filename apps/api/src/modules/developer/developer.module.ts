import { Body, Controller, Delete, Get, Module, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import { UserRoleCode } from '@tenderiq/database';
import { AuthUser, CurrentUser, Roles } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';
import { encryptField, sha256Hex } from '../../common/crypto.util';

@ApiTags('Developer API Platform')
@ApiBearerAuth()
@UseGuards(TenantGuard)
@Controller('developer')
export class DeveloperController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('api-keys')
  listKeys(@CurrentUser() user: AuthUser) {
    return this.prisma.aPIKey.findMany({
      where: { organizationId: user.organizationId! },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        scopes: true,
        rateLimitRpm: true,
        monthlyQuota: true,
        lastUsedAt: true,
        revokedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Roles(UserRoleCode.ORG_ADMIN)
  @Post('api-keys')
  async createKey(
    @CurrentUser() user: AuthUser,
    @Body() body: { name: string; scopes: string[] },
  ) {
    const rawKey = `tiq_live_${crypto.randomBytes(24).toString('hex')}`;
    const keyPrefix = rawKey.slice(0, 14);
    const created = await this.prisma.aPIKey.create({
      data: {
        organizationId: user.organizationId!,
        createdById: user.userId,
        name: body.name,
        keyPrefix,
        keyHash: sha256Hex(rawKey),
        scopes: body.scopes?.length ? body.scopes : ['tenders:read'],
      },
    });
    await this.audit.log({
      organizationId: user.organizationId!,
      actorId: user.userId,
      action: 'API_KEY_CREATED',
      resourceType: 'APIKey',
      resourceId: created.id,
    });
    return {
      id: created.id,
      name: created.name,
      keyPrefix: created.keyPrefix,
      rawKey, // Shown only once at creation
      scopes: created.scopes,
    };
  }

  @Roles(UserRoleCode.ORG_ADMIN)
  @Delete('api-keys/:id')
  async revokeKey(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    const key = await this.prisma.aPIKey.findFirst({
      where: { id, organizationId: user.organizationId! },
    });
    if (!key) throw new NotFoundException('API key not found');
    await this.prisma.aPIKey.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    return { revoked: true };
  }

  @Get('usage')
  async getUsage(@CurrentUser() user: AuthUser) {
    const [apiCalls, aiCalls] = await Promise.all([
      this.prisma.aPIUsageLog.count({ where: { organizationId: user.organizationId! } }),
      this.prisma.aIUsageLog.aggregate({
        where: { organizationId: user.organizationId! },
        _count: { id: true },
        _sum: { inputTokens: true, outputTokens: true },
      }),
    ]);
    return {
      apiCalls,
      aiRequests: aiCalls._count.id,
      aiInputTokens: aiCalls._sum.inputTokens ?? 0,
      aiOutputTokens: aiCalls._sum.outputTokens ?? 0,
    };
  }

  @Get('webhooks')
  listWebhooks(@CurrentUser() user: AuthUser) {
    return this.prisma.webhookSubscription.findMany({
      where: { organizationId: user.organizationId! },
      select: { id: true, targetUrl: true, events: true, isActive: true, createdAt: true },
    });
  }

  @Roles(UserRoleCode.ORG_ADMIN)
  @Post('webhooks')
  createWebhook(
    @CurrentUser() user: AuthUser,
    @Body() body: { targetUrl: string; events: string[] },
  ) {
    const secret = crypto.randomBytes(20).toString('hex');
    return this.prisma.webhookSubscription.create({
      data: {
        organizationId: user.organizationId!,
        targetUrl: body.targetUrl,
        events: body.events,
        secretEnc: encryptField(secret),
      },
      select: { id: true, targetUrl: true, events: true, isActive: true },
    });
  }
}

@Module({
  controllers: [DeveloperController],
})
export class DeveloperModule {}
