import { Global, Injectable, Module } from '@nestjs/common';
import { PrismaService } from './prisma.module';

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  async log(params: {
    organizationId?: string;
    actorId?: string;
    action: string;
    resourceType: string;
    resourceId?: string;
    ipAddress?: string;
    userAgent?: string;
    details?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          organizationId: params.organizationId,
          actorId: params.actorId,
          action: params.action,
          resourceType: params.resourceType,
          resourceId: params.resourceId,
          ipAddress: params.ipAddress,
          userAgent: params.userAgent,
          details: (params.details ?? {}) as object,
        },
      });
    } catch (err) {
      console.error('[AuditService] Failed to write audit log:', (err as Error).message);
    }
  }

  async logActivity(params: {
    organizationId: string;
    userId?: string;
    entityType: string;
    entityId: string;
    action: string;
    summary: string;
    metadata?: Record<string, unknown>;
  }): Promise<void> {
    try {
      await this.prisma.activityLog.create({
        data: {
          organizationId: params.organizationId,
          userId: params.userId,
          entityType: params.entityType,
          entityId: params.entityId,
          action: params.action,
          summary: params.summary,
          metadata: (params.metadata ?? {}) as object,
        },
      });
    } catch (err) {
      console.error('[AuditService] Failed to write activity log:', (err as Error).message);
    }
  }
}

@Global()
@Module({
  providers: [AuditService],
  exports: [AuditService],
})
export class AuditModule {}
