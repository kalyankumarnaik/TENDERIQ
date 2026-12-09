import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatINR,
  formatIndianCompact,
  formatISTDateTime,
  slugify,
  sanitizePlainText,
  calculateSmartBid,
} from '../dist/index.js';

describe('@tenderiq/utils', () => {
  it('formats INR amounts and returns Not Disclosed for missing values', () => {
    assert.equal(formatINR(null), 'Not Disclosed');
    assert.equal(formatINR(undefined), 'Not Disclosed');
    assert.match(formatINR(125000), /1,25,000/);
    assert.equal(formatIndianCompact(25000000), '₹2.50 Cr');
    assert.equal(formatIndianCompact(450000), '₹4.50 L');
  });

  it('formats IST datetimes explicitly and handles missing dates', () => {
    assert.equal(formatISTDateTime(null), 'Not Disclosed');
    assert.match(formatISTDateTime('2026-12-10T10:00:00Z'), /IST$/);
  });

  it('slugifies titles and sanitizes HTML brackets', () => {
    assert.equal(slugify('Solar PV Plant (2.5 MW)!'), 'solar-pv-plant-2-5-mw');
    assert.equal(sanitizePlainText('<script>alert(1)</script>'), '&lt;script&gt;alert(1)&lt;/script&gt;');
  });

  it('calculates markup vs margin bids consistently', () => {
    const base = {
      materialCost: 1000,
      labourCost: 0,
      equipmentCost: 0,
      transportationCost: 0,
      subcontractorCost: 0,
      adminExpenses: 0,
      insuranceCost: 0,
      financingCost: 0,
      overheadPct: 0,
      contingencyPct: 0,
      taxPct: 18,
      profitPct: 20,
    };
    const markup = calculateSmartBid({ ...base, pricingMode: 'MARKUP' });
    const margin = calculateSmartBid({ ...base, pricingMode: 'MARGIN' });
    assert.equal(markup.suggestedInternalQuotation, 1200);
    assert.equal(margin.suggestedInternalQuotation, 1250);
  });
});
