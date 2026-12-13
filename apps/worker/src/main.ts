import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';

const rootEnv = path.resolve(__dirname, '../../../.env');
if (fs.existsSync(rootEnv) && typeof process.loadEnvFile === 'function') {
  process.loadEnvFile(rootEnv);
}

import { Worker, Queue } from 'bullmq';
import { prisma } from '@tenderiq/database';
import { PrivateObjectStorage } from '@tenderiq/storage';
import { EmailDispatcher } from '@tenderiq/notifications';

const REDIS_URL = process.env.REDIS_URL || 'redis://localhost:6379';
const AI_SERVICE_URL = process.env.AI_SERVICE_URL || 'http://localhost:8000';

const workerEphemeralSecrets = new Map<string, string>();
/** Resolves a runtime secret for worker jobs without hardcoded credentials. */
function resolveWorkerSecret(name: string): string {
  const configured = process.env[name];
  if (configured && configured.trim().length > 0) return configured.trim();
  if (process.env.NODE_ENV === 'production') {
    throw new Error(`Missing required worker secret: ${name}`);
  }
  let value = workerEphemeralSecrets.get(name);
  if (!value) {
    value = crypto.randomBytes(32).toString('hex');
    workerEphemeralSecrets.set(name, value);
  }
  return value;
}

const AI_SERVICE_SECRET = resolveWorkerSecret('AI_SERVICE_SECRET');

const storage = new PrivateObjectStorage({
  driver: process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local',
  localBasePath: process.env.LOCAL_STORAGE_PATH || './storage',
  endpoint: process.env.STORAGE_ENDPOINT,
  region: process.env.STORAGE_REGION,
  accessKey: process.env.STORAGE_ACCESS_KEY,
  secretKey: process.env.STORAGE_SECRET_KEY,
  bucket: process.env.STORAGE_BUCKET,
  signingSecret: resolveWorkerSecret('JWT_ACCESS_SECRET'),
});

const emailer = new EmailDispatcher({
  host: process.env.SMTP_HOST,
  port: process.env.SMTP_PORT ? Number(process.env.SMTP_PORT) : 587,
  user: process.env.SMTP_USER,
  password: process.env.SMTP_PASSWORD,
  from: process.env.SMTP_FROM || 'TenderIQ <noreply@tenderiq.local>',
});

async function startWorkers() {
  console.log('[Worker] Starting TenderIQ background workers...');

  const connection = { url: REDIS_URL };

  // 1. Document Extraction & Chunking Worker
  const docWorker = new Worker(
    'document-processing',
    async (job) => {
      const { tenderDocumentId, storageKey, mimeType } = job.data as {
        tenderDocumentId: string;
        storageKey: string;
        mimeType: string;
      };

      await prisma.tenderDocument.update({
        where: { id: tenderDocumentId },
        data: { extractionStatus: 'PROCESSING' },
      });

      try {
        const buffer = await storage.getObjectBuffer(storageKey);
        const res = await fetch(`${AI_SERVICE_URL}/documents/extract`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Internal-Service-Token': AI_SERVICE_SECRET,
          },
          body: JSON.stringify({
            filename: storageKey.split('/').pop() || 'document',
            mimeType,
            contentBase64: buffer.toString('base64'),
          }),
          signal: AbortSignal.timeout(45000),
        });

        if (!res.ok) {
          throw new Error(`AI extraction returned HTTP ${res.status}`);
        }

        const extracted = (await res.json()) as {
          fullText: string;
          pageCount: number;
          chunks: Array<{ chunkIndex: number; pageNumber: number; sectionTitle?: string; content: string }>;
        };

        await prisma.tenderDocument.update({
          where: { id: tenderDocumentId },
          data: {
            extractedText: extracted.fullText,
            pageCount: extracted.pageCount,
            extractionStatus: 'COMPLETED',
          },
        });

        if (extracted.chunks?.length) {
          await prisma.documentChunk.deleteMany({ where: { tenderDocumentId } });
          await prisma.documentChunk.createMany({
            data: extracted.chunks.map((c) => ({
              tenderDocumentId,
              chunkIndex: c.chunkIndex,
              pageNumber: c.pageNumber,
              sectionTitle: c.sectionTitle,
              content: c.content,
              tokenCount: Math.ceil(c.content.length / 4),
            })),
          });
        }
        return { status: 'COMPLETED', chunks: extracted.chunks?.length ?? 0 };
      } catch (err) {
        await prisma.tenderDocument.update({
          where: { id: tenderDocumentId },
          data: { extractionStatus: 'FAILED' },
        });
        throw err;
      }
    },
    { connection, concurrency: 3 },
  );

  // 2. Reminders & Document Expiry Worker
  const reminderWorker = new Worker(
    'reminders-notifications',
    async () => {
      const now = new Date();
      const dueReminders = await prisma.reminder.findMany({
        where: { isSent: false, remindAt: { lte: now } },
        include: { user: true },
        take: 100,
      });

      for (const r of dueReminders) {
        await prisma.notification.create({
          data: {
            userId: r.userId,
            category: 'DEADLINE',
            title: `Reminder: ${r.title}`,
            message: `Scheduled reminder triggered at ${now.toISOString()}`,
          },
        });
        if (r.channel === 'EMAIL' && r.user.email) {
          await emailer.send({
            to: r.user.email,
            subject: `TenderIQ Reminder: ${r.title}`,
            text: `Your scheduled procurement reminder "${r.title}" is due.`,
          });
        }
        await prisma.reminder.update({
          where: { id: r.id },
          data: { isSent: true, sentAt: now },
        });
      }

      // Check expiring vault certificates within 14 days
      const soon = new Date(now.getTime() + 14 * 86400000);
      const expiringDocs = await prisma.document.findMany({
        where: { deletedAt: null, expiryDate: { gte: now, lte: soon } },
        take: 50,
      });
      for (const doc of expiringDocs) {
        await prisma.notification.create({
          data: {
            userId: doc.uploadedById,
            category: 'EXPIRY',
            title: `Document Expiring Soon: ${doc.title}`,
            message: `Vault document (${doc.category}) expires on ${doc.expiryDate?.toISOString().slice(0, 10)}.`,
            actionUrl: '/vault',
          },
        });
      }

      return { remindersSent: dueReminders.length, expiringAlerts: expiringDocs.length };
    },
    { connection },
  );

  const reminderQueue = new Queue('reminders-notifications', { connection });
  await reminderQueue.upsertJobScheduler(
    'check-reminders-every-5m',
    { every: 5 * 60 * 1000 },
    { name: 'sweep-reminders', data: {} },
  );

  docWorker.on('failed', (job, err) => {
    console.error(`[docWorker] Job ${job?.id} failed:`, err.message);
  });
  reminderWorker.on('failed', (job, err) => {
    console.error(`[reminderWorker] Job ${job?.id} failed:`, err.message);
  });

  console.log('[Worker] Workers listening on Redis:', REDIS_URL);
}

startWorkers().catch((err) => {
  console.error('[Worker] Fatal startup error:', err);
  process.exit(1);
});
