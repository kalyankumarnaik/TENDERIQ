import * as crypto from 'crypto';
import { decryptField, encryptField, sha256Hex } from '../src/common/crypto.util';

describe('Crypto Field Encryption & Hashing', () => {
  it('encrypts and decrypts sensitive fields via AES-256-GCM', () => {
    const samplePayload = `totp_${crypto.randomBytes(8).toString('hex')}`;
    const encrypted = encryptField(samplePayload);
    expect(encrypted).not.toContain(samplePayload);
    expect(encrypted.split('.')).toHaveLength(3);
    expect(decryptField(encrypted)).toBe(samplePayload);
  });

  it('produces unique ciphertexts for identical plaintexts using random IV', () => {
    const a = encryptField('29ABCDE1234F1Z5');
    const b = encryptField('29ABCDE1234F1Z5');
    expect(a).not.toBe(b);
    expect(decryptField(a)).toBe('29ABCDE1234F1Z5');
    expect(decryptField(b)).toBe('29ABCDE1234F1Z5');
  });

  it('rejects tampered ciphertext payloads', () => {
    const enc = encryptField('sensitive-webhook-secret');
    const parts = enc.split('.');
    parts[2] = parts[2].slice(0, -2) + 'AA';
    expect(() => decryptField(parts.join('.'))).toThrow();
  });

  it('computes deterministic SHA-256 hex digests', () => {
    expect(sha256Hex('tenderiq')).toHaveLength(64);
    expect(sha256Hex('tenderiq')).toBe(sha256Hex('tenderiq'));
  });
});
