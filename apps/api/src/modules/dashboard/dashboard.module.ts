import { Controller, Get, Module } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { PrismaService } from '../../common/prisma.module';

@ApiTags('Dashboard')
@ApiBearerAuth()
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('summary')
  async getSummary(@CurrentUser() user: AuthUser) {
    const orgId = user.organizationId;
    const now = new Date();
    const sevenDaysLater = new Date(now.getTime() + 7 * 86400000);
    const thirtyDaysLater = new Date(now.getTime() + 30 * 86400000);
    const sevenDaysAgo = new Date(now.getTime() - 7 * 86400000);

    const [
      newlyDiscoveredCount,
      savedTendersCount,
      activeTendersList,
      corrigendumTenders,
      unreadNotifications,
    ] = await Promise.all([
      this.prisma.tender.count({ where: { createdAt: { gte: sevenDaysAgo }, status: 'ACTIVE' } }),
      this.prisma.savedTender.count({ where: { userId: user.userId } }),
      this.prisma.tender.findMany({
        where: { status: { in: ['ACTIVE', 'CORRIGENDUM_ISSUED'] } },
        take: 6,
        orderBy: { closingDate: 'asc' },
        select: {
          id: true,
          referenceNumber: true,
          slug: true,
          title: true,
          state: true,
          estimatedValue: true,
          closingDate: true,
          hasCorrigendum: true,
          isDemo: true,
          category: { select: { name: true } },
        },
      }),
      this.prisma.tenderCorrigendum.findMany({
        take: 5,
        orderBy: { publishedAt: 'desc' },
        include: { tender: { select: { id: true, referenceNumber: true, title: true, slug: true } } },
      }),
      this.prisma.notification.count({ where: { userId: user.userId, isRead: false } }),
    ]);

    if (!orgId) {
      return {
        hasOrganization: false,
        metrics: {
          newlyDiscoveredTenders: newlyDiscoveredCount,
          savedTenders: savedTendersCount,
          activeBids: 0,
          submittedBids: 0,
          awardedContracts: 0,
          estimatedPipelineValueInr: 0,
          upcomingDeadlines7d: 0,
          pendingTasks: 0,
          expiringDocuments30d: 0,
          unreadNotifications,
        },
        recentTenders: activeTendersList,
        recentCorrigenda: corrigendumTenders,
        recommendations: [],
        teamActivities: [],
        calculatedFromStoredDataAt: now.toISOString(),
      };
    }

    const [
      activeBids,
      submittedBids,
      awardedContracts,
      pipelineWorkspaces,
      upcomingDeadlines7d,
      pendingTasks,
      expiringDocuments30d,
      recommendations,
      teamActivities,
    ] = await Promise.all([
      this.prisma.bidWorkspace.count({
        where: {
          organizationId: orgId,
          stageCode: { notIn: ['AWARDED', 'NOT_AWARDED', 'CANCELLED', 'WITHDRAWN'] },
        },
      }),
      this.prisma.bidWorkspace.count({
        where: { organizationId: orgId, stageCode: { in: ['SUBMITTED', 'TECHNICAL_EVALUATION', 'FINANCIAL_EVALUATION'] } },
      }),
      this.prisma.contract.count({ where: { organizationId: orgId } }),
      this.prisma.bidWorkspace.findMany({
        where: {
          organizationId: orgId,
          stageCode: { notIn: ['NOT_AWARDED', 'CANCELLED', 'WITHDRAWN'] },
        },
        select: { estimatedBidAmount: true, tender: { select: { estimatedValue: true } } },
      }),
      this.prisma.calendarEvent.count({
        where: { organizationId: orgId, startsAt: { gte: now, lte: sevenDaysLater } },
      }),
      this.prisma.task.count({
        where: { organizationId: orgId, status: { in: ['TODO', 'IN_PROGRESS', 'BLOCKED'] } },
      }),
      this.prisma.document.count({
        where: {
          organizationId: orgId,
          deletedAt: null,
          expiryDate: { gte: now, lte: thirtyDaysLater },
        },
      }),
      this.prisma.tenderRecommendation.findMany({
        where: { organizationId: orgId },
        take: 5,
        orderBy: { relevanceScore: 'desc' },
        include: {
          tender: {
            select: {
              id: true,
              referenceNumber: true,
              slug: true,
              title: true,
              state: true,
              estimatedValue: true,
              closingDate: true,
              isDemo: true,
            },
          },
        },
      }),
      this.prisma.activityLog.findMany({
        where: { organizationId: orgId },
        take: 8,
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { profile: { select: { fullName: true } } } } },
      }),
    ]);

    const pipelineValue = pipelineWorkspaces.reduce((acc, w) => {
      const val = w.estimatedBidAmount ?? w.tender.estimatedValue;
      return acc + (val ? Number(val) : 0);
    }, 0);

    return {
      hasOrganization: true,
      metrics: {
        newlyDiscoveredTenders: newlyDiscoveredCount,
        savedTenders: savedTendersCount,
        activeBids,
        submittedBids,
        awardedContracts,
        estimatedPipelineValueInr: pipelineValue,
        upcomingDeadlines7d,
        pendingTasks,
        expiringDocuments30d,
        unreadNotifications,
      },
      recentTenders: activeTendersList,
      recentCorrigenda: corrigendumTenders,
      recommendations,
      teamActivities,
      calculatedFromStoredDataAt: now.toISOString(),
    };
  }
}

@Module({
  controllers: [DashboardController],
})
export class DashboardModule {}
