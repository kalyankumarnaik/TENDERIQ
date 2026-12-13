import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  PaymentGatewayClient,
  verifyRazorpayPaymentSignature,
  verifyRazorpayWebhookSignature,
} from '../dist/index.js';

describe('@tenderiq/payments', () => {
  it('falls back to SANDBOX_MOCK order when credentials are unconfigured', async () => {
    const client = new PaymentGatewayClient();
    assert.equal(client.isConfigured(), false);
    const order = await client.createOrder({ amountInr: 1499, receiptId: 'rec_1' });
    assert.equal(order.provider, 'SANDBOX_MOCK');
    assert.equal(order.amountPaise, 149900);
    assert.equal(order.isMock, true);
  });

  it('verifies payment and webhook HMAC-SHA256 signatures', () => {
    const secret = crypto.randomBytes(16).toString('hex');
    const paymentSig = crypto.createHmac('sha256', secret).update('ord_1|pay_1').digest('hex');
    assert.equal(verifyRazorpayPaymentSignature('ord_1', 'pay_1', paymentSig, secret), true);
    assert.equal(verifyRazorpayPaymentSignature('ord_1', 'pay_1', 'wrong', secret), false);

    const body = '{"event":"payment.captured"}';
    const whSig = crypto.createHmac('sha256', secret).update(body).digest('hex');
    assert.equal(verifyRazorpayWebhookSignature(body, whSig, secret), true);
  });
});
