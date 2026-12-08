import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  registerSchema,
  businessOnboardingSchema,
  bidCalculationSchema,
} from '../dist/index.js';

describe('@tenderiq/validation', () => {
  it('enforces strong passwords in registerSchema', () => {
    assert.equal(
      registerSchema.safeParse({ email: 'a@b.com', password: 'weak', fullName: 'Test User' }).success,
      false,
    );
    assert.equal(
      registerSchema.safeParse({ email: 'a@b.com', password: 'Strong1Password', fullName: 'Test User' }).success,
      true,
    );
  });

  it('validates optional GSTIN and PAN formats when provided', () => {
    const valid = businessOnboardingSchema.safeParse({
      businessName: 'Apex Tech',
      businessType: 'Private Limited',
      industry: 'IT',
      registeredLocation: 'Bengaluru',
      gstNumber: '29ABCDE1234F1Z5',
      panNumber: 'ABCDE1234F',
    });
    assert.equal(valid.success, true);

    const invalidPan = businessOnboardingSchema.safeParse({
      businessName: 'Apex Tech',
      businessType: 'Private Limited',
      industry: 'IT',
      registeredLocation: 'Bengaluru',
      panNumber: '12345',
    });
    assert.equal(invalidPan.success, false);
  });

  it('applies defaults in bidCalculationSchema', () => {
    const parsed = bidCalculationSchema.parse({ materialCost: 50000 });
    assert.equal(parsed.pricingMode, 'MARGIN');
    assert.equal(parsed.taxPct, 18);
  });
});
