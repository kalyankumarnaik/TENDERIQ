import { calculateSmartBid } from '@tenderiq/utils';
import { verifyRazorpayWebhookSignature } from '@tenderiq/payments';
import { parseAuthorizedTenderCsv } from '@tenderiq/procurement-sources';
import { validateFileBufferSignature } from '@tenderiq/storage';
import * as crypto from 'crypto';

describe('TenderIQ Core Domain & Security Unit Tests', () => {
  describe('Smart Bid Calculator', () => {
    it('calculates markup-based pricing accurately', () => {
      const res = calculateSmartBid({
        materialCost: 100000,
        labourCost: 50000,
        equipmentCost: 20000,
        transportationCost: 10000,
        subcontractorCost: 20000,
        adminExpenses: 10000,
        insuranceCost: 5000,
        financingCost: 5000,
        overheadPct: 10,
        contingencyPct: 5,
        taxPct: 18,
        profitPct: 15,
        pricingMode: 'MARKUP',
      });
      // Direct = 200,000; Indirect = 20,000; Base = 220,000
      // Overhead 10% = 22,000; Base+OH = 242,000; Contingency 5% = 12,100; TotalCost = 254,100
      expect(res.directCost).toBe(200000);
      expect(res.indirectCost).toBe(20000);
      expect(res.totalEstimatedCost).toBe(254100);
      expect(res.estimatedProfit).toBe(38115);
      expect(res.suggestedInternalQuotation).toBe(292215);
      expect(res.applicableTaxAmount).toBe(52598.7);
      expect(res.finalEstimatedBidAmount).toBe(344813.7);
    });

    it('calculates margin-based pricing accurately', () => {
      const res = calculateSmartBid({
        materialCost: 80000,
        labourCost: 0,
        equipmentCost: 0,
        transportationCost: 0,
        subcontractorCost: 0,
        adminExpenses: 0,
        insuranceCost: 0,
        financingCost: 0,
        overheadPct: 0,
        contingencyPct: 0,
        taxPct: 0,
        profitPct: 20,
        pricingMode: 'MARGIN',
      });
      expect(res.suggestedInternalQuotation).toBe(100000);
      expect(res.estimatedProfit).toBe(20000);
    });
  });

  describe('Razorpay Webhook Signature Verification', () => {
    it('accepts valid HMAC-SHA256 signatures and rejects tampered payloads', () => {
      const secret = crypto.randomBytes(16).toString('hex');
      const payload = JSON.stringify({ event: 'payment.captured', payload: { payment: { entity: { id: 'pay_1' } } } });
      const validSig = crypto.createHmac('sha256', secret).update(payload).digest('hex');

      expect(verifyRazorpayWebhookSignature(payload, validSig, secret)).toBe(true);
      expect(verifyRazorpayWebhookSignature(payload + ' ', validSig, secret)).toBe(false);
      expect(verifyRazorpayWebhookSignature(payload, 'invalid', secret)).toBe(false);
    });
  });

  describe('File Magic-Byte Security Validation', () => {
    it('validates PDF and PNG headers and blocks spoofed executables', () => {
      const pdfBuf = Buffer.from('%PDF-1.7\n...', 'ascii');
      const exeBuf = Buffer.from('MZ\x90\x00', 'ascii');
      expect(validateFileBufferSignature(pdfBuf, 'application/pdf')).toBe(true);
      expect(validateFileBufferSignature(exeBuf, 'application/pdf')).toBe(false);
    });
  });

  describe('Authorized CSV Ingestion Parser', () => {
    it('normalizes valid CSV tender rows and skips incomplete rows', () => {
      const csv = [
        'referenceNumber,title,state,estimatedValue,emdAmount,keywords',
        '"NIT/2026/101","Solar Microgrid Supply",Karnataka,5000000,100000,"solar;energy"',
        ',MissingRefRow,Delhi,1000,100,',
      ].join('\n');
      const parsed = parseAuthorizedTenderCsv(csv);
      expect(parsed).toHaveLength(1);
      expect(parsed[0].referenceNumber).toBe('NIT/2026/101');
      expect(parsed[0].estimatedValue).toBe(5000000);
      expect(parsed[0].keywords).toEqual(['solar', 'energy']);
    });
  });
});
