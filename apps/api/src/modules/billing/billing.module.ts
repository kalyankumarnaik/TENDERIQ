import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Module,
  NotFoundException,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import * as crypto from 'crypto';
import { Request } from 'express';
import { PaymentStatus, SubscriptionStatus, SubscriptionTier } from '@tenderiq/database';
import { verifyRazorpayWebhookSignature } from '@tenderiq/payments';
import { AuthUser, CurrentUser, Public } from '../../common/decorators';
import { TenantGuard } from '../../common/guards/auth.guards';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';
import { IntegrationsService } from '../../common/integrations.module';

@ApiTags('Subscriptions & Payments')
@Controller('billing')
export class BillingController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly integrations: IntegrationsService,
    private readonly audit: AuditService,
  ) {}

  @Public()
  @Get('plans')
  listPlans() {
    return this.prisma.subscriptionPlan.findMany({
      where: { isActive: true },
      orderBy: { monthlyPriceInr: 'asc' },
    });
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Get('subscription')
  async currentSubscription(@CurrentUser() user: AuthUser) {
    const sub = await this.prisma.subscription.findFirst({
      where: { organizationId: user.organizationId! },
      include: { plan: true, payments: { orderBy: { createdAt: 'desc' }, take: 5 } },
      orderBy: { createdAt: 'desc' },
    });
    const invoices = await this.prisma.invoice.findMany({
      where: { organizationId: user.organizationId! },
      orderBy: { issuedAt: 'desc' },
      take: 10,
    });
    return { subscription: sub, invoices };
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Post('checkout')
  async createCheckout(
    @CurrentUser() user: AuthUser,
    @Body() body: { tier: SubscriptionTier; billingCycle?: 'MONTHLY' | 'ANNUAL' },
  ) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { tier: body.tier } });
    if (!plan) throw new NotFoundException('Subscription plan not found');
    if (plan.isCustom) {
      throw new BadRequestException('Enterprise plans require custom sales onboarding');
    }

    const amountInr =
      body.billingCycle === 'ANNUAL' && plan.annualPriceInr
        ? Number(plan.annualPriceInr)
        : Number(plan.monthlyPriceInr);

    const receiptId = `tiq_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const order = await this.integrations.payments.createOrder({
      amountInr: Math.max(amountInr, 0),
      receiptId,
      notes: { organizationId: user.organizationId!, tier: plan.tier },
    });

    const idempotencyKey = `checkout_${user.organizationId}_${order.orderId}`;
    const payment = await this.prisma.payment.create({
      data: {
        organizationId: user.organizationId!,
        amountInr,
        provider: order.provider,
        razorpayOrderId: order.orderId,
        idempotencyKey,
        status: amountInr === 0 ? PaymentStatus.CAPTURED : PaymentStatus.CREATED,
      },
    });

    if (amountInr === 0) {
      await this.activatePlan(user.organizationId!, plan.id, 30);
    }

    return { order, payment, plan };
  }

  @ApiBearerAuth()
  @UseGuards(TenantGuard)
  @Post('subscription/cancel')
  async cancelSubscription(@CurrentUser() user: AuthUser) {
    const sub = await this.prisma.subscription.findFirst({
      where: { organizationId: user.organizationId!, status: SubscriptionStatus.ACTIVE },
      orderBy: { createdAt: 'desc' },
    });
    if (!sub) throw new NotFoundException('No active subscription found');
    const updated = await this.prisma.subscription.update({
      where: { id: sub.id },
      data: { cancelAtPeriodEnd: true },
    });
    await this.audit.log({
      organizationId: user.organizationId!,
      actorId: user.userId,
      action: 'SUBSCRIPTION_CANCEL_SCHEDULED',
      resourceType: 'Subscription',
      resourceId: sub.id,
    });
    return updated;
  }

  @Public()
  @Post('webhooks/razorpay')
  async handleRazorpayWebhook(
    @Req() req: Request & { rawBody?: Buffer },
    @Headers('x-razorpay-signature') signature: string,
    @Body() payload: Record<string, unknown>,
  ) {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET || '';
    const rawBody = req.rawBody ? req.rawBody : JSON.stringify(payload);
    if (!webhookSecret || !verifyRazorpayWebhookSignature(rawBody, signature, webhookSecret)) {
      throw new BadRequestException('Invalid Razorpay webhook signature');
    }

    const event = String(payload.event || '');
    const paymentEntity = (payload as { payload?: { payment?: { entity?: Record<string, unknown> } } }).payload
      ?.payment?.entity;
    const orderId = paymentEntity?.order_id ? String(paymentEntity.order_id) : undefined;
    const paymentId = paymentEntity?.id ? String(paymentEntity.id) : undefined;

    if (!orderId) {
      return { received: true, ignored: true };
    }

    // Idempotent processing
    const existingPayment = await this.prisma.payment.findUnique({
      where: { razorpayOrderId: orderId },
    });
    if (!existingPayment) {
      return { received: true, matched: false };
    }
    if (existingPayment.status === PaymentStatus.CAPTURED && event === 'payment.captured') {
      return { received: true, idempotentDuplicate: true };
    }

    if (event === 'payment.captured') {
      await this.prisma.payment.update({
        where: { id: existingPayment.id },
        data: {
          status: PaymentStatus.CAPTURED,
          razorpayPaymentId: paymentId,
          rawWebhookPayload: payload as object,
        },
      });
      const notes = (paymentEntity?.notes as Record<string, string>) || {};
      const tier = (notes.tier as SubscriptionTier) || SubscriptionTier.STARTER;
      const plan = await this.prisma.subscriptionPlan.findUnique({ where: { tier } });
      if (plan) {
        await this.activatePlan(existingPayment.organizationId, plan.id, 30);
      }
      await this.prisma.invoice.create({
        data: {
          organizationId: existingPayment.organizationId,
          invoiceNumber: `INV-${Date.now()}`,
          invoiceType: 'SUBSCRIPTION',
          amountInr: existingPayment.amountInr,
          taxInr: 0,
          totalInr: existingPayment.amountInr,
          status: 'PAID',
          paidAt: new Date(),
        },
      });
    } else if (event === 'payment.failed') {
      await this.prisma.payment.update({
        where: { id: existingPayment.id },
        data: { status: PaymentStatus.FAILED, rawWebhookPayload: payload as object },
      });
    }

    return { received: true, processed: event };
  }

  private async activatePlan(organizationId: string, planId: string, durationDays: number) {
    await this.prisma.subscription.updateMany({
      where: { organizationId, status: SubscriptionStatus.ACTIVE },
      data: { status: SubscriptionStatus.EXPIRED },
    });
    return this.prisma.subscription.create({
      data: {
        organizationId,
        planId,
        status: SubscriptionStatus.ACTIVE,
        currentPeriodEnd: new Date(Date.now() + durationDays * 86400000),
      },
    });
  }
}

@Module({
  controllers: [BillingController],
})
export class BillingModule {}
