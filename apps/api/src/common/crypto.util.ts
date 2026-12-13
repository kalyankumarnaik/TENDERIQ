import * as crypto from 'crypto';
import { resolveRuntimeSecret } from './runtime-secrets';

/**
 * Resolves the 32-byte AES-256-GCM key from `FIELD_ENCRYPTION_KEY` (64 hex chars)
 * or falls back to a process-scoped ephemeral key in non-production environments.
 */
function getAesKey(): Buffer {
  const hex = resolveRuntimeSecret('FIELD_ENCRYPTION_KEY');
  if (/^[0-9a-fA-F]{64}$/.test(hex)) {
    return Buffer.from(hex, 'hex');
  }
  return crypto.createHash('sha256').update(hex).digest();
}

/** Encrypts a UTF-8 string using AES-256-GCM with a random 96-bit IV. */
export function encryptField(plaintext: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getAesKey(), iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64url')}.${tag.toString('base64url')}.${encrypted.toString('base64url')}`;
}

/** Decrypts an `iv.tag.ciphertext` AES-256-GCM payload produced by `encryptField`. */
export function decryptField(payload: string): string {
  const [ivB64, tagB64, dataB64] = payload.split('.');
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error('Malformed encrypted payload');
  }
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    getAesKey(),
    Buffer.from(ivB64, 'base64url'),
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64url')),
    decipher.final(),
  ]);
  return decrypted.toString('utf8');
}

/** Computes a lowercase hexadecimal SHA-256 digest of a UTF-8 input string. */
export function sha256Hex(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}
