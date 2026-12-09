import { Body, Controller, Get, Module, Param, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { UserRoleCode, VerificationStatus } from '@tenderiq/database';
import { AuthUser, CurrentUser, Roles } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';

@ApiTags('Platform Administration')
@ApiBearerAuth()
@Roles(UserRoleCode.PLATFORM_ADMIN, UserRoleCode.SUPER_ADMIN)
@Controller('admin')
export class AdminController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  @Get('overview')
  async overview() {
    const [users, organizations, tenders, activeBids, syncLogs, aiLogs, tickets] = await Promise.all([
      this.prisma.user.count(),
      this.prisma.organization.count(),
      this.prisma.tender.count(),
      this.prisma.bidWorkspace.count(),
      this.prisma.sourceSyncLog.findMany({ take: 10, orderBy: { startedAt: 'desc' }, include: { source: true } }),
      this.prisma.aIUsageLog.aggregate({ _count: { id: true }, _sum: { inputTokens: true, outputTokens: true } }),
      this.prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
    ]);
    return {
      counts: { users, organizations, tenders, activeBids, openTickets: tickets },
      aiUsage: {
        requests: aiLogs._count.id,
        inputTokens: aiLogs._sum.inputTokens ?? 0,
        outputTokens: aiLogs._sum.outputTokens ?? 0,
      },
      recentSyncLogs: syncLogs,
    };
  }

  @Get('users')
  listUsers() {
    return this.prisma.user.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        role: true,
        isActive: true,
        isEmailVerified: true,
        twoFactorEnabled: true,
        createdAt: true,
        profile: { select: { fullName: true } },
      },
    });
  }

  @Patch('users/:id/status')
  async toggleUser(
    @CurrentUser() actor: AuthUser,
    @Param('id') id: string,
    @Body() body: { isActive: boolean; role?: UserRoleCode },
  ) {
    const updated = await this.prisma.user.update({
      where: { id },
      data: { isActive: body.isActive, ...(body.role ? { role: body.role } : {}) },
    });
    await this.audit.log({
      actorId: actor.userId,
      action: 'ADMIN_USER_UPDATED',
      resourceType: 'User',
      resourceId: id,
      details: body,
    });
    return updated;
  }

  @Patch('businesses/:profileId/verify')
  async verifyBusiness(
    @CurrentUser() actor: AuthUser,
    @Param('profileId') profileId: string,
    @Body() body: { status: VerificationStatus },
  ) {
    const updated = await this.prisma.businessProfile.update({
      where: { id: profileId },
      data: { verificationStatus: body.status },
    });
    await this.audit.log({
      actorId: actor.userId,
      action: 'ADMIN_BUSINESS_VERIFICATION',
      resourceType: 'BusinessProfile',
      resourceId: profileId,
      details: { status: body.status },
    });
    return updated;
  }

  @Patch('consultants/:consultantId/verify')
  async verifyConsultant(
    @CurrentUser() actor: AuthUser,
    @Param('consultantId') consultantId: string,
    @Body() body: { status: VerificationStatus },
  ) {
    const updated = await this.prisma.consultant.update({
      where: { id: consultantId },
      data: { verificationStatus: body.status },
    });
    await this.audit.log({
      actorId: actor.userId,
      action: 'ADMIN_CONSULTANT_VERIFICATION',
      resourceType: 'Consultant',
      resourceId: consultantId,
      details: { status: body.status },
    });
    return updated;
  }

  @Get('feature-flags')
  listFlags() {
    return this.prisma.featureFlag.findMany({ orderBy: { key: 'asc' } });
  }

  @Post('feature-flags/:key')
  async setFlag(
    @CurrentUser() actor: AuthUser,
    @Param('key') key: string,
    @Body() body: { isEnabled: boolean },
  ) {
    const updated = await this.prisma.featureFlag.upsert({
      where: { key },
      update: { isEnabled: body.isEnabled },
      create: { key, isEnabled: body.isEnabled },
    });
    await this.audit.log({
      actorId: actor.userId,
      action: 'ADMIN_FEATURE_FLAG_UPDATED',
      resourceType: 'FeatureFlag',
      resourceId: key,
      details: body,
    });
    return updated;
  }

  @Get('audit-logs')
  listAuditLogs() {
    return this.prisma.auditLog.findMany({
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: { actor: { select: { email: true } } },
    });
  }
}

@Module({
  controllers: [AdminController],
})
export class AdminModule {}
