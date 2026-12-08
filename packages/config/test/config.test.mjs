import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { INDIAN_STATES, TENDER_CATEGORIES, TENDERIQ_BRAND } from '../dist/index.js';

describe('@tenderiq/config', () => {
  it('contains 27 unique tender categories', () => {
    assert.equal(TENDER_CATEGORIES.length, 27);
    const slugs = new Set(TENDER_CATEGORIES.map((c) => c.slug));
    assert.equal(slugs.size, 27);
  });

  it('includes Indian states and independent portal disclaimer', () => {
    assert.ok(INDIAN_STATES.includes('Karnataka'));
    assert.ok(INDIAN_STATES.includes('Maharashtra'));
    assert.match(TENDERIQ_BRAND.disclaimer, /not an official government procurement portal/i);
  });
});
