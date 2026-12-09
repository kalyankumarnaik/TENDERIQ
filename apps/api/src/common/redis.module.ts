import { Global, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
import { Queue } from 'bullmq';

@Injectable()
export class RedisService implements OnModuleDestroy {
  private client?: Redis;
  private queues = new Map<string, Queue>();

  constructor() {
    if (process.env.SKIP_REDIS_CONNECT === 'true') return;
    const url = process.env.REDIS_URL || 'redis://localhost:6379';
    try {
      this.client = new Redis(url, {
        maxRetriesPerRequest: null,
        lazyConnect: true,
        retryStrategy: (times) => (times > 2 ? null : 500),
      });
      this.client.on('error', () => {
        // Handled gracefully when Redis is offline in local unit test mode
      });
    } catch {
      this.client = undefined;
    }
  }

  getClient(): Redis | undefined {
    return this.client;
  }

  getQueue(name: string): Queue | undefined {
    if (!this.client || process.env.SKIP_REDIS_CONNECT === 'true') return undefined;
    if (!this.queues.has(name)) {
      this.queues.set(
        name,
        new Queue(name, {
          connection: { url: process.env.REDIS_URL || 'redis://localhost:6379' },
          defaultJobOptions: {
            attempts: 3,
            backoff: { type: 'exponential', delay: 2000 },
            removeOnComplete: 200,
            removeOnFail: 500,
          },
        }),
      );
    }
    return this.queues.get(name);
  }

  async enqueue(queueName: string, jobName: string, data: Record<string, unknown>, jobId?: string) {
    const queue = this.getQueue(queueName);
    if (!queue) return null;
    try {
      return await queue.add(jobName, data, jobId ? { jobId } : undefined);
    } catch {
      return null;
    }
  }

  async onModuleDestroy() {
    for (const q of this.queues.values()) {
      await q.close().catch(() => undefined);
    }
    if (this.client) {
      await this.client.quit().catch(() => undefined);
    }
  }
}

@Global()
@Module({
  providers: [RedisService],
  exports: [RedisService],
})
export class RedisModule {}
