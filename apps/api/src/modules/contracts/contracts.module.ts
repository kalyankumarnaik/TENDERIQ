import { Body, Controller, Get, Module, NotFoundException, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';

@ApiTags('Contracts & Financial Tracking')
@ApiBearerAuth()
@UseGuards(TenantGuard)
@Controller('contracts')
export class ContractsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  listContracts(@CurrentUser() user: AuthUser) {
    return this.prisma.contract.findMany({
      where: { organizationId: user.organizationId! },
      include: { milestones: true, payments: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post()
  createContract(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      bidWorkspaceId?: string;
      contractNumber: string;
      title: string;
      clientAuthority: string;
      contractValueInr: number;
      performanceSecurityInr?: number;
      startDate: string;
      endDate: string;
    },
  ) {
    return this.prisma.contract.create({
      data: {
        organizationId: user.organizationId!,
        bidWorkspaceId: body.bidWorkspaceId,
        contractNumber: body.contractNumber,
        title: body.title,
        clientAuthority: body.clientAuthority,
        contractValueInr: body.contractValueInr,
        performanceSecurityInr: body.performanceSecurityInr,
        startDate: new Date(body.startDate),
        endDate: new Date(body.endDate),
      },
    });
  }

  @Post(':id/milestones')
  async addMilestone(
    @CurrentUser() user: AuthUser,
    @Param('id') id: string,
    @Body() body: { title: string; deliverable?: string; dueDate: string },
  ) {
    const contract = await this.prisma.contract.findFirst({
      where: { id, organizationId: user.organizationId! },
    });
    if (!contract) throw new NotFoundException('Contract not found');
    return this.prisma.contractMilestone.create({
      data: { contractId: id, title: body.title, deliverable: body.deliverable, dueDate: new Date(body.dueDate) },
    });
  }

  @Patch('milestones/:milestoneId')
  async updateMilestone(
    @CurrentUser() user: AuthUser,
    @Param('milestoneId') milestoneId: string,
    @Body() body: { status: string },
  ) {
    const m = await this.prisma.contractMilestone.findUnique({
      where: { id: milestoneId },
      include: { contract: true },
    });
    if (!m || m.contract.organizationId !== user.organizationId!) {
      throw new NotFoundException('Milestone not found');
    }
    return this.prisma.contractMilestone.update({
      where: { id: milestoneId },
      data: {
        status: body.status,
        completedAt: body.status === 'COMPLETED' ? new Date() : null,
      },
    });
  }

  @Get('finance/ledger')
  async getFinancialLedger(@CurrentUser() user: AuthUser) {
    const txns = await this.prisma.financialTransaction.findMany({
      where: { organizationId: user.organizationId! },
      orderBy: { transactionDate: 'desc' },
    });

    const totalOutflow = txns
      .filter((t) => t.direction === 'OUTFLOW')
      .reduce((s, t) => s + Number(t.amountInr), 0);
    const totalInflow = txns
      .filter((t) => t.direction === 'INFLOW')
      .reduce((s, t) => s + Number(t.amountInr), 0);

    return {
      disclaimer:
        'Manually entered financial tracking and project estimates. TenderIQ does not initiate banking transactions or guarantees.',
      summary: {
        totalOutflowInr: totalOutflow,
        totalInflowInr: totalInflow,
        netPositionInr: totalInflow - totalOutflow,
      },
      transactions: txns,
    };
  }

  @Post('finance/transactions')
  recordTransaction(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      contractId?: string;
      tenderId?: string;
      txnType: string;
      direction: 'INFLOW' | 'OUTFLOW';
      amountInr: number;
      isEstimate?: boolean;
      referenceNote?: string;
      transactionDate?: string;
    },
  ) {
    return this.prisma.financialTransaction.create({
      data: {
        organizationId: user.organizationId!,
        contractId: body.contractId,
        tenderId: body.tenderId,
        txnType: body.txnType,
        direction: body.direction,
        amountInr: body.amountInr,
        isEstimate: body.isEstimate ?? false,
        referenceNote: body.referenceNote,
        transactionDate: body.transactionDate ? new Date(body.transactionDate) : new Date(),
      },
    });
  }
}

@Module({
  controllers: [ContractsController],
})
export class ContractsModule {}
