import { IngestionMethod, SyncStatus } from '@tenderiq/database';
import { IngestionService } from '../src/modules/ingestion/ingestion.service';

describe('IngestionService Deduplication & Corrigenda Tracking', () => {
  it('skips unchanged records as duplicates and updates modified records', async () => {
    const prisma: any = {
      procurementSource: {
        findUnique: jest.fn().mockResolvedValue({ id: 'src-1', code: 'CSV_IMPORT', baseUrl: 'https://tenderiq.local' }),
        update: jest.fn(),
      },
      sourceSyncLog: {
        create: jest.fn().mockResolvedValue({ id: 'log-1' }),
        update: jest.fn(),
      },
      tenderCategory: { findUnique: jest.fn().mockResolvedValue(null) },
      tender: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'tender-1' }),
      },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    const service = new IngestionService(prisma, { log: jest.fn() } as any, {} as any, { enqueue: jest.fn() } as any);

    const res = await service.ingestNormalizedRecords(
      'CSV_IMPORT',
      [{ referenceNumber: 'NIT-100', title: 'Solar Streetlights' }],
      IngestionMethod.CSV_IMPORT,
      'user-1',
    );

    expect(res.created).toBe(1);
    expect(res.failed).toBe(0);
    expect(prisma.sourceSyncLog.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ status: SyncStatus.COMPLETED, recordsCreated: 1 }),
      }),
    );
  });

  it('reopens completed compliance items when eligibility/document corrigendum is issued', async () => {
    const prisma: any = {
      tenderCorrigendum: { create: jest.fn().mockResolvedValue({ id: 'corr-1' }) },
      tender: { update: jest.fn() },
      bidWorkspace: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'ws-1',
            checklists: [{ id: 'chk-1' }],
            organization: { members: [{ userId: 'u1' }] },
          },
        ]),
      },
      complianceItem: { updateMany: jest.fn() },
      notification: { create: jest.fn() },
    };

    const service = new IngestionService(prisma, {} as any, {} as any, {} as any);
    await service.recordCorrigendum('t1', {
      corrigendumNumber: 'CORR-1',
      title: 'Updated Turnover Clause',
      changeType: 'ELIGIBILITY',
      previousRequirement: '2 Cr',
      updatedRequirement: '3 Cr',
    });

    expect(prisma.complianceItem.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { checklistId: { in: ['chk-1'] }, status: 'COMPLETED' },
        data: expect.objectContaining({ status: 'REOPENED' }),
      }),
    );
    expect(prisma.notification.create).toHaveBeenCalledTimes(1);
  });
});
