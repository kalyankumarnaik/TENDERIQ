import * as crypto from 'crypto';

export interface CreateOrderInput {
  amountInr: number;
  receiptId: string;
  notes?: Record<string, string>;
}

export interface PaymentOrderResult {
  provider: 'RAZORPAY' | 'SANDBOX_MOCK';
  orderId: string;
  amountPaise: number;
  currency: string;
  keyId: string;
  isMock: boolean;
}

/**
 * Constant-time HMAC-SHA256 hex digest verification shared across webhook and checkout flows.
 */
export function verifyHmacSha256(
  payload: string | Buffer,
  signature: string,
  secret: string,
): boolean {
  if (!signature || !secret) {
    return false;
  }
  const expected = crypto
    .createHmac('sha256', secret)
    .update(payload)
    .digest('hex');

  const sigBuf = Buffer.from(signature, 'utf8');
  const expBuf = Buffer.from(expected, 'utf8');
  if (sigBuf.length !== expBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/** Verifies an incoming Razorpay webhook payload using `X-Razorpay-Signature`. */
export function verifyRazorpayWebhookSignature(
  rawBody: string | Buffer,
  signature: string,
  webhookSecret: string,
): boolean {
  return verifyHmacSha256(rawBody, signature, webhookSecret);
}

/** Verifies a client checkout payment signature (`orderId|paymentId`) against key secret. */
export function verifyRazorpayPaymentSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  keySecret: string,
): boolean {
  if (!orderId || !paymentId) {
    return false;
  }
  return verifyHmacSha256(`${orderId}|${paymentId}`, signature, keySecret);
}

export class PaymentGatewayClient {
  constructor(
    private readonly keyId?: string,
    private readonly keySecret?: string,
  ) {}

  isConfigured(): boolean {
    return Boolean(this.keyId && this.keySecret);
  }

  async createOrder(input: CreateOrderInput): Promise<PaymentOrderResult> {
    const amountPaise = Math.round(input.amountInr * 100);
    if (!this.isConfigured()) {
      return {
        provider: 'SANDBOX_MOCK',
        orderId: `order_mock_${crypto.randomBytes(6).toString('hex')}`,
        amountPaise,
        currency: 'INR',
        keyId: 'rzp_test_mock_not_configured',
        isMock: true,
      };
    }

    const auth = Buffer.from(`${this.keyId}:${this.keySecret}`).toString('base64');
    const response = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: 'INR',
        receipt: input.receiptId,
        notes: input.notes ?? {},
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`Razorpay order creation failed (${response.status}): ${errText}`);
    }
    const data = (await response.json()) as { id: string; amount: number; currency: string };
    return {
      provider: 'RAZORPAY',
      orderId: data.id,
      amountPaise: data.amount,
      currency: data.currency,
      keyId: this.keyId!,
      isMock: false,
    };
  }
}
