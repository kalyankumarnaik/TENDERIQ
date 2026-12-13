import { BadRequestException } from '@nestjs/common';
import * as crypto from 'crypto';
import { PaymentStatus } from '@tenderiq/database';
import { BillingController } from '../src/modules/billing/billing.module';

describe('BillingController Razorpay Webhook Idempotency', () => {
  const secret = crypto.randomBytes(16).toString('hex');

  beforeAll(() => {
    process.env.RAZORPAY_WEBHOOK_SECRET = secret;
  });

  it('rejects invalid Razorpay webhook signature', async () => {
    const controller = new BillingController({} as any, {} as any, {} as any);
    await expect(
      controller.handleRazorpayWebhook({} as any, 'bad_signature', { event: 'payment.captured' }),
    ).rejects.toThrow(BadRequestException);
  });

  it('processes duplicate payment.captured webhooks idempotently', async () => {
    const payload = {
      event: 'payment.captured',
      payload: { payment: { entity: { id: 'pay_123', order_id: 'order_123' } } },
    };
    const rawBody = JSON.stringify(payload);
    const sig = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');

    const prisma: any = {
      payment: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'p1',
          organizationId: 'org-1',
          status: PaymentStatus.CAPTURED,
        }),
        update: jest.fn(),
      },
    };
    const controller = new BillingController(prisma, {} as any, {} as any);
    const res = await controller.handleRazorpayWebhook({ rawBody: Buffer.from(rawBody) } as any, sig, payload);

    expect(res).toEqual({ received: true, idempotentDuplicate: true });
    expect(prisma.payment.update).not.toHaveBeenCalled();
  });
});
