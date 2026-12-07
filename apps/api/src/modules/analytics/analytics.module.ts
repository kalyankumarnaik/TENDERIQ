import { Controller, Get, Module, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';

@ApiTags('Business Intelligence & Analytics')
@ApiBearerAuth()
@UseGuards(TenantGuard)
@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('overview')
  async getOverview(@CurrentUser() user: AuthUser) {
    const orgId = user.organizationId!;
    const [
      tendersByState,
      tendersByCategory,
      workspacesByStage,
      totalVaultDocs,
      expiringDocs,
      awards,
    ] = await Promise.all([
      this.prisma.tender.groupBy({
        by: ['state'],
        where: { state: { not: null } },
        _count: { id: true },
        _sum: { estimatedValue: true },
        orderBy: { _count: { id: 'desc' } },
        take: 10,
      }),
      this.prisma.tender.groupBy({
        by: ['categoryId'],
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
        take: 8,
      }),
      this.prisma.bidWorkspace.groupBy({
        by: ['stageCode'],
        where: { organizationId: orgId },
        _count: { id: true },
        _sum: { estimatedBidAmount: true },
      }),
      this.prisma.document.count({ where: { organizationId: orgId, deletedAt: null } }),
      this.prisma.document.count({
        where: {
          organizationId: orgId,
          deletedAt: null,
          expiryDate: { lte: new Date(Date.now() + 30 * 86400000) },
        },
      }),
      this.prisma.tenderAward.findMany({ take: 10, orderBy: { awardDate: 'desc' } }),
    ]);

    const categoryIds = tendersByCategory.map((c) => c.categoryId).filter(Boolean) as string[];
    const categories = await this.prisma.tenderCategory.findMany({
      where: { id: { in: categoryIds } },
      select: { id: true, name: true },
    });
    const catMap = new Map(categories.map((c) => [c.id, c.name]));

    const totalBids = workspacesByStage.reduce((s, w) => s + w._count.id, 0);
    const awardedBids = workspacesByStage.find((w) => w.stageCode === 'AWARDED')?._count.id ?? 0;

    return {
      generatedAt: new Date().toISOString(),
      sourceNote: 'Metrics computed solely from stored TenderIQ database records.',
      stateDistribution: tendersByState.map((s) => ({
        state: s.state || 'Unknown',
        count: s._count.id,
        totalEstimatedValue: Number(s._sum.estimatedValue ?? 0),
      })),
      categoryDistribution: tendersByCategory.map((c) => ({
        category: c.categoryId ? catMap.get(c.categoryId) || 'Uncategorized' : 'Uncategorized',
        count: c._count.id,
      })),
      bidPipelineByStage: workspacesByStage.map((w) => ({
        stage: w.stageCode,
        count: w._count.id,
        valueInr: Number(w._sum.estimatedBidAmount ?? 0),
      })),
      conversionStats: {
        totalWorkspaces: totalBids,
        awardedCount: awardedBids,
        awardRatePct: totalBids > 0 ? Math.round((awardedBids / totalBids) * 100) : 0,
      },
      documentReadiness: {
        totalVaultDocs,
        expiringWithin30Days: expiringDocs,
      },
      historicalAwards: awards,
    };
  }
}

@Module({
  controllers: [AnalyticsController],
})
export class AnalyticsModule {}
