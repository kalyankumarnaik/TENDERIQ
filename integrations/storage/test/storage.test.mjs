import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import fs from 'node:fs/promises';
import crypto from 'node:crypto';
import { PrivateObjectStorage, validateFileBufferSignature } from '../dist/index.js';

describe('@tenderiq/storage', () => {
  it('validates file magic bytes for PDF, PNG, JPEG, and rejects spoofed binaries', () => {
    assert.equal(validateFileBufferSignature(Buffer.from('%PDF-1.5'), 'application/pdf'), true);
    assert.equal(validateFileBufferSignature(Buffer.from([0x89, 0x50, 0x4e, 0x47]), 'image/png'), true);
    assert.equal(validateFileBufferSignature(Buffer.from([0xff, 0xd8, 0xff, 0xe0]), 'image/jpeg'), true);
    assert.equal(validateFileBufferSignature(Buffer.from('MZ\x90\x00'), 'application/pdf'), false);
  });

  it('stores, reads, and deletes objects in local private storage', async () => {
    const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'tiq-storage-'));
    const storage = new PrivateObjectStorage({
      driver: 'local',
      localBasePath: tmpDir,
      signingSecret: crypto.randomBytes(24).toString('hex'),
    });

    const content = Buffer.from('%PDF-1.7 test content');
    const { sha256 } = await storage.putObject('vault/org/test.pdf', content, 'application/pdf');
    assert.equal(sha256.length, 64);

    const readBack = await storage.getObjectBuffer('vault/org/test.pdf');
    assert.deepEqual(readBack, content);

    await storage.deleteObject('vault/org/test.pdf');
    await fs.rm(tmpDir, { recursive: true, force: true });
  });
});
