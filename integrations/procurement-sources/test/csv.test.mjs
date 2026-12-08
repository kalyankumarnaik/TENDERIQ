import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseAuthorizedTenderCsv } from '../dist/index.js';

describe('@tenderiq/procurement-sources', () => {
  it('parses quoted CSV fields and preserves isDemo metadata', () => {
    const csv = [
      'referenceNumber,title,state,estimatedValue,keywords,isDemo',
      '"NIT/2026/A","Supply of ""Smart"" Poles, Phase II",Karnataka,7500000,"iot;lighting",true',
    ].join('\n');

    const records = parseAuthorizedTenderCsv(csv);
    assert.equal(records.length, 1);
    assert.equal(records[0].title, 'Supply of "Smart" Poles, Phase II');
    assert.equal(records[0].estimatedValue, 7500000);
    assert.deepEqual(records[0].keywords, ['iot', 'lighting']);
    assert.equal(records[0].isDemo, true);
  });
});
