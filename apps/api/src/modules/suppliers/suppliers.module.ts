import { Body, Controller, Get, Module, NotFoundException, Param, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import { AuthUser, CurrentUser } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';

@ApiTags('Suppliers & RFQs')
@ApiBearerAuth()
@UseGuards(TenantGuard)
@Controller('supply-chain')
export class SuppliersController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('suppliers')
  listSuppliers(@CurrentUser() user: AuthUser) {
    return this.prisma.supplier.findMany({
      where: { organizationId: user.organizationId! },
      include: { products: true, _count: { select: { quotations: true } } },
      orderBy: { name: 'asc' },
    });
  }

  @Post('suppliers')
  createSupplier(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      name: string;
      category: string;
      gstNumber?: string;
      contactName?: string;
      contactEmail?: string;
      contactPhone?: string;
      location?: string;
    },
  ) {
    return this.prisma.supplier.create({
      data: { organizationId: user.organizationId!, ...body },
    });
  }

  @Post('suppliers/:supplierId/products')
  async addProduct(
    @CurrentUser() user: AuthUser,
    @Param('supplierId') supplierId: string,
    @Body() body: { name: string; sku?: string; unit: string; lastPrice?: number },
  ) {
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: supplierId, organizationId: user.organizationId! },
    });
    if (!supplier) throw new NotFoundException('Supplier not found');
    return this.prisma.supplierProduct.create({
      data: { supplierId, ...body },
    });
  }

  @Get('rfqs')
  listRfqs(@CurrentUser() user: AuthUser) {
    return this.prisma.rFQ.findMany({
      where: { organizationId: user.organizationId! },
      include: {
        items: true,
        quotations: { include: { supplier: { select: { id: true, name: true } } } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  @Post('rfqs')
  createRfq(
    @CurrentUser() user: AuthUser,
    @Body()
    body: {
      title: string;
      deliveryLocation?: string;
      requiredByDate?: string;
      submissionDeadline?: string;
      evaluationCriteria?: string;
      items: Array<{ description: string; specification?: string; unit: string; quantity: number }>;
    },
  ) {
    return this.prisma.rFQ.create({
      data: {
        organizationId: user.organizationId!,
        title: body.title,
        referenceCode: `RFQ-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
        deliveryLocation: body.deliveryLocation,
        requiredByDate: body.requiredByDate ? new Date(body.requiredByDate) : undefined,
        submissionDeadline: body.submissionDeadline ? new Date(body.submissionDeadline) : undefined,
        evaluationCriteria: body.evaluationCriteria,
        items: { create: body.items ?? [] },
      },
      include: { items: true },
    });
  }

  @Post('rfqs/:rfqId/quotations')
  async recordQuotation(
    @CurrentUser() user: AuthUser,
    @Param('rfqId') rfqId: string,
    @Body()
    body: {
      supplierId: string;
      totalAmountInr: number;
      deliveryDays?: number;
      validityDays?: number;
      notes?: string;
    },
  ) {
    const rfq = await this.prisma.rFQ.findFirst({
      where: { id: rfqId, organizationId: user.organizationId! },
    });
    if (!rfq) throw new NotFoundException('RFQ not found');
    const supplier = await this.prisma.supplier.findFirst({
      where: { id: body.supplierId, organizationId: user.organizationId! },
    });
    if (!supplier) throw new NotFoundException('Supplier not found in organization');

    return this.prisma.supplierQuotation.create({
      data: { rfqId, ...body },
    });
  }
}

@Module({
  controllers: [SuppliersController],
})
export class SuppliersModule {}
