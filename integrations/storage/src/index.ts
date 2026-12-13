import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { S3Client, PutObjectCommand, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface StorageConfig {
  driver: 's3' | 'local';
  localBasePath?: string;
  endpoint?: string;
  region?: string;
  accessKey?: string;
  secretKey?: string;
  bucket?: string;
  signingSecret: string;
}

const ALLOWED_MAGIC_BYTES: Record<string, (buf: Buffer) => boolean> = {
  'application/pdf': (b) => b.subarray(0, 4).toString('ascii') === '%PDF',
  'image/png': (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  'image/jpeg': (b) => b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])),
  'application/zip': (b) => b.subarray(0, 2).toString('ascii') === 'PK',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': (b) =>
    b.subarray(0, 2).toString('ascii') === 'PK',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': (b) =>
    b.subarray(0, 2).toString('ascii') === 'PK',
  'text/plain': () => true,
  'text/csv': () => true,
};

/** Builds a `StorageConfig` from standard environment variables with local fallback. */
export function createStorageConfigFromEnv(signingSecret: string): StorageConfig {
  return {
    driver: process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
    localBasePath: process.env.LOCAL_STORAGE_PATH || './storage',
    endpoint: process.env.STORAGE_ENDPOINT,
    region: process.env.STORAGE_REGION,
    accessKey: process.env.STORAGE_ACCESS_KEY,
    secretKey: process.env.STORAGE_SECRET_KEY,
    bucket: process.env.STORAGE_BUCKET,
    signingSecret,
  };
}

/** Validates file magic-byte headers against an allowlist of supported procurement MIME types. */
export function validateFileBufferSignature(buffer: Buffer, mimeType: string): boolean {
  if (!buffer || buffer.length === 0) return false;
  const validator = ALLOWED_MAGIC_BYTES[mimeType];
  if (!validator) return false;
  return validator(buffer);
}

export class PrivateObjectStorage {
  private s3?: S3Client;
  private localBase: string;

  constructor(private readonly config: StorageConfig) {
    this.localBase = path.resolve(config.localBasePath || './storage');
    if (config.driver === 's3' && config.endpoint && config.accessKey && config.secretKey) {
      this.s3 = new S3Client({
        endpoint: config.endpoint,
        region: config.region || 'ap-south-1',
        credentials: {
          accessKeyId: config.accessKey,
          secretAccessKey: config.secretKey,
        },
        forcePathStyle: true,
      });
    }
  }

  async putObject(key: string, body: Buffer, contentType: string): Promise<{ sha256: string }> {
    const safeKey = key.replace(/^\/+/, '').replace(/\.\./g, '');
    const sha256 = crypto.createHash('sha256').update(body).digest('hex');

    if (this.s3 && this.config.bucket) {
      await this.s3.send(
        new PutObjectCommand({
          Bucket: this.config.bucket,
          Key: safeKey,
          Body: body,
          ContentType: contentType,
        }),
      );
      return { sha256 };
    }

    const fullPath = path.resolve(this.localBase, safeKey);
    if (!fullPath.startsWith(this.localBase)) {
      throw new Error('Invalid storage path');
    }
    await fs.mkdir(path.dirname(fullPath), { recursive: true });
    await fs.writeFile(fullPath, body);
    return { sha256 };
  }

  async getObjectBuffer(key: string): Promise<Buffer> {
    const safeKey = key.replace(/^\/+/, '').replace(/\.\./g, '');
    if (this.s3 && this.config.bucket) {
      const res = await this.s3.send(
        new GetObjectCommand({ Bucket: this.config.bucket, Key: safeKey }),
      );
      const bytes = await res.Body?.transformToByteArray();
      return Buffer.from(bytes || []);
    }
    const fullPath = path.resolve(this.localBase, safeKey);
    if (!fullPath.startsWith(this.localBase)) {
      throw new Error('Invalid storage path');
    }
    return fs.readFile(fullPath);
  }

  async deleteObject(key: string): Promise<void> {
    const safeKey = key.replace(/^\/+/, '').replace(/\.\./g, '');
    if (this.s3 && this.config.bucket) {
      await this.s3.send(
        new DeleteObjectCommand({ Bucket: this.config.bucket, Key: safeKey }),
      );
      return;
    }
    const fullPath = path.resolve(this.localBase, safeKey);
    if (fullPath.startsWith(this.localBase)) {
      await fs.rm(fullPath, { force: true });
    }
  }

  async createSignedDownloadToken(
    key: string,
    expiresInSeconds = 180,
  ): Promise<{ mode: 's3' | 'local'; urlOrToken: string; expiresAt: string }> {
    const safeKey = key.replace(/^\/+/, '').replace(/\.\./g, '');
    const expiresAtDate = new Date(Date.now() + expiresInSeconds * 1000);

    if (this.s3 && this.config.bucket) {
      const url = await getSignedUrl(
        this.s3,
        new GetObjectCommand({ Bucket: this.config.bucket, Key: safeKey }),
        { expiresIn: expiresInSeconds },
      );
      return { mode: 's3', urlOrToken: url, expiresAt: expiresAtDate.toISOString() };
    }

    const exp = Math.floor(expiresAtDate.getTime() / 1000);
    const payload = Buffer.from(JSON.stringify({ key: safeKey, exp })).toString('base64url');
    const sig = crypto
      .createHmac('sha256', this.config.signingSecret)
      .update(payload)
      .digest('base64url');
    return {
      mode: 'local',
      urlOrToken: `${payload}.${sig}`,
      expiresAt: expiresAtDate.toISOString(),
    };
  }

  verifySignedDownloadToken(token: string): { key: string } | null {
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac('sha256', this.config.signingSecret)
      .update(payload)
      .digest('base64url');
    if (sig.length !== expected.length) return null;
    if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
    const decoded = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      key: string;
      exp: number;
    };
    if (Date.now() / 1000 > decoded.exp) return null;
    return { key: decoded.key };
  }
}
