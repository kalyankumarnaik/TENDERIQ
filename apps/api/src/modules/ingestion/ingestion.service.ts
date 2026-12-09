import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as crypto from 'crypto';
import { IngestionMethod, SyncStatus, TenderStatus } from '@tenderiq/database';
import { parseAuthorizedTenderCsv } from '@tenderiq/procurement-sources';
import { validateFileBufferSignature } from '@tenderiq/storage';
import { NormalizedTenderRecord } from '@tenderiq/types';
import { slugify } from '@tenderiq/utils';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';
import { IntegrationsService } from '../../common/integrations.module';
import { RedisService } from '../../common/redis.module';

@Injectable()
export class IngestionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly integrations: IntegrationsService,
    private readonly redis: RedisService,
  ) {}

  async listSources() {
    return this.prisma.procurementSource.findMany({
      orderBy: { name: 'asc' },
      include: {
        syncLogs: { take: 3, orderBy: { startedAt: 'desc' } },
        _count: { select: { tenders: true } },
      },
    });
  }

  async ingestNormalizedRecords(
    sourceCode: string,
    records: NormalizedTenderRecord[],
    method: IngestionMethod,
    actorId?: string,
  ) {
    const source = await this.prisma.procurementSource.findUnique({ where: { code: sourceCode } });
    if (!source) throw new NotFoundException(`Procurement source ${sourceCode} not found`);

    const syncLog = await this.prisma.sourceSyncLog.create({
      data: {
        sourceId: source.id,
        status: SyncStatus.STARTED,
        recordsFetched: records.length,
      },
    });

    let created = 0;
    let updated = 0;
    let duplicates = 0;
    let failed = 0;
    const ingestedIds: string[] = [];

    for (const rec of records) {
      try {
        if (!rec.referenceNumber || !rec.title) {
          failed++;
          continue;
        }
        const contentHash = crypto
          .createHash('sha256')
          .update(
            JSON.stringify({
              title: rec.title,
              closingDate: rec.closingDate,
              estimatedValue: rec.estimatedValue,
              emdAmount: rec.emdAmount,
              scopeOfWork: rec.scopeOfWork,
            }),
          )
          .digest('hex');

        const category = rec.categorySlug
          ? await this.prisma.tenderCategory.findUnique({ where: { slug: rec.categorySlug } })
          : null;

        const extId = rec.externalTenderId || rec.referenceNumber;
        const existing = await this.prisma.tender.findFirst({
          where: {
            OR: [
              { sourceId: source.id, externalTenderId: extId },
              { referenceNumber: rec.referenceNumber },
            ],
          },
        });

        if (existing) {
          if (existing.contentHash === contentHash) {
            duplicates++;
            ingestedIds.push(existing.id);
            continue;
          }

          // Track version history and corrigendum when key procurement terms change
          const latestVersion = await this.prisma.tenderVersion.count({ where: { tenderId: existing.id } });
          await this.prisma.tenderVersion.create({
            data: {
              tenderId: existing.id,
              versionNumber: latestVersion + 1,
              snapshot: existing as unknown as object,
              changeReason: 'Authorized re-ingestion detected updated fields',
            },
          });

          const deadlineChanged =
            rec.closingDate &&
            existing.closingDate &&
            new Date(rec.closingDate).getTime() !== existing.closingDate.getTime();

          await this.prisma.tender.update({
            where: { id: existing.id },
            data: {
              title: rec.title,
              description: rec.description ?? existing.description,
              scopeOfWork: rec.scopeOfWork ?? existing.scopeOfWork,
              estimatedValue: rec.estimatedValue ?? existing.estimatedValue,
              emdAmount: rec.emdAmount ?? existing.emdAmount,
              closingDate: rec.closingDate ? new Date(rec.closingDate) : existing.closingDate,
              hasCorrigendum: deadlineChanged ? true : existing.hasCorrigendum,
              status: deadlineChanged ? TenderStatus.CORRIGENDUM_ISSUED : existing.status,
              contentHash,
              lastSyncedAt: new Date(),
            },
          });

          if (deadlineChanged) {
            await this.recordCorrigendum(existing.id, {
              corrigendumNumber: `CORR-${latestVersion + 1}`,
              title: 'Submission Deadline Amended',
              changeType: 'DEADLINE',
              previousRequirement: existing.closingDate?.toISOString() || 'Not Disclosed',
              updatedRequirement: rec.closingDate,
              impactSummary: 'Closing date updated during ingestion; review internal schedule and compliance tasks.',
              sourceReference: rec.officialSourceUrl || source.baseUrl,
            });
          }

          updated++;
          ingestedIds.push(existing.id);
        } else {
          const slugBase = slugify(`${rec.referenceNumber}-${rec.title}`).slice(0, 72) || 'tender';
          const slug = `${slugBase}-${crypto.randomBytes(3).toString('hex')}`;
          const tender = await this.prisma.tender.create({
            data: {
              sourceId: source.id,
              externalTenderId: extId,
              referenceNumber: rec.referenceNumber,
              slug,
              title: rec.title,
              description: rec.description,
              scopeOfWork: rec.scopeOfWork,
              issuingAuthorityName: rec.authorityName,
              departmentName: rec.departmentName,
              tenderType: rec.tenderType,
              procurementMethod: rec.procurementMethod,
              categoryId: category?.id,
              state: rec.state,
              district: rec.district,
              workLocation: rec.location,
              estimatedValue: rec.estimatedValue,
              emdAmount: rec.emdAmount,
              tenderFee: rec.tenderFee,
              publicationDate: rec.publicationDate ? new Date(rec.publicationDate) : new Date(),
              closingDate: rec.closingDate ? new Date(rec.closingDate) : undefined,
              openingDate: rec.openingDate ? new Date(rec.openingDate) : undefined,
              officialSourceUrl: rec.officialSourceUrl || source.baseUrl,
              ingestionMethod: method,
              keywords: rec.keywords ?? [],
              isDemo: Boolean(rec.isDemo),
              contentHash,
              lastSyncedAt: new Date(),
            },
          });
          created++;
          ingestedIds.push(tender.id);
        }
      } catch {
        failed++;
      }
    }

    const finalStatus =
      failed > 0 && created === 0 && updated === 0
        ? SyncStatus.FAILED
        : failed > 0
          ? SyncStatus.PARTIAL
          : SyncStatus.COMPLETED;

    await this.prisma.$transaction([
      this.prisma.sourceSyncLog.update({
        where: { id: syncLog.id },
        data: {
          status: finalStatus,
          recordsCreated: created,
          recordsUpdated: updated,
          duplicatesCount: duplicates,
          failedCount: failed,
          completedAt: new Date(),
        },
      }),
      this.prisma.procurementSource.update({
        where: { id: source.id },
        data: { lastSyncedAt: new Date(), lastStatus: finalStatus },
      }),
    ]);

    if (actorId) {
      await this.audit.log({
        actorId,
        action: 'TENDER_INGESTION_RUN',
        resourceType: 'SourceSyncLog',
        resourceId: syncLog.id,
        details: { sourceCode, created, updated, duplicates, failed },
      });
    }

    return { syncLogId: syncLog.id, created, updated, duplicates, failed, ingestedIds };
  }

  async importCsv(csvText: string, actorId: string) {
    const records = parseAuthorizedTenderCsv(csvText);
    if (records.length === 0) {
      throw new BadRequestException('No valid tender rows found in CSV (requires referenceNumber and title columns)');
    }
    return this.ingestNormalizedRecords('CSV_IMPORT', records, IngestionMethod.CSV_IMPORT, actorId);
  }

  async createManualTender(body: NormalizedTenderRecord, actorId: string) {
    return this.ingestNormalizedRecords('MANUAL_UPLOAD', [body], IngestionMethod.MANUAL_UPLOAD, actorId);
  }

  async uploadTenderDocument(
    tenderId: string,
    file: Express.Multer.File,
    documentType: string,
    title: string | undefined,
    organizationId?: string,
  ) {
    const tender = await this.prisma.tender.findUnique({ where: { id: tenderId } });
    if (!tender) throw new NotFoundException('Tender not found');
    if (!file) throw new BadRequestException('Document file is required');
    if (file.size > 25 * 1024 * 1024) {
      throw new BadRequestException('File exceeds 25 MB limit');
    }
    if (!validateFileBufferSignature(file.buffer, file.mimetype)) {
      throw new BadRequestException(`Unsupported or invalid file signature for MIME ${file.mimetype}`);
    }

    const storageKey = `tenders/${tenderId}/${Date.now()}-${file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const { sha256 } = await this.integrations.storage.putObject(storageKey, file.buffer, file.mimetype);

    const doc = await this.prisma.tenderDocument.create({
      data: {
        tenderId,
        title: title || file.originalname,
        documentType: documentType || 'NIT',
        fileName: file.originalname,
        mimeType: file.mimetype,
        fileSizeBytes: file.size,
        storageKey,
        sha256Hash: sha256,
        uploadedByOrgId: organizationId,
        extractionStatus: 'PENDING',
      },
    });

    await this.redis.enqueue('document-processing', 'extract-tender-doc', {
      tenderDocumentId: doc.id,
      tenderId,
      storageKey,
      mimeType: file.mimetype,
    });

    return doc;
  }

  async recordCorrigendum(
    tenderId: string,
    data: {
      corrigendumNumber: string;
      title: string;
      changeType: string;
      previousRequirement?: string;
      updatedRequirement?: string;
      impactSummary?: string;
      sourceReference?: string;
    },
  ) {
    const corrigendum = await this.prisma.tenderCorrigendum.create({
      data: {
        tenderId,
        ...data,
      },
    });

    await this.prisma.tender.update({
      where: { id: tenderId },
      data: { hasCorrigendum: true, status: TenderStatus.CORRIGENDUM_ISSUED },
    });

    // Notify organizations tracking this tender and reopen impacted compliance items
    const workspaces = await this.prisma.bidWorkspace.findMany({
      where: { tenderId },
      include: {
        organization: { include: { members: { where: { isActive: true } } } },
        checklists: { select: { id: true } },
      },
    });

    for (const ws of workspaces) {
      if (ws.checklists.length > 0 && ['ELIGIBILITY', 'DOCUMENT', 'MANDATORY_DOC', 'FINANCIAL'].includes(data.changeType)) {
        await this.prisma.complianceItem.updateMany({
          where: { checklistId: { in: ws.checklists.map((c) => c.id) }, status: 'COMPLETED' },
          data: { status: 'REOPENED', notes: `Reopened due to ${data.corrigendumNumber}: ${data.title}` },
        });
      }
      for (const member of ws.organization.members) {
        await this.prisma.notification.create({
          data: {
            userId: member.userId,
            category: 'CORRIGENDUM',
            title: `Corrigendum Issued: ${data.corrigendumNumber}`,
            message: `${data.title} — ${data.impactSummary || 'Review updated tender terms.'}`,
            actionUrl: `/tenders/${tenderId}`,
          },
        });
      }
    }

    return corrigendum;
  }
}
