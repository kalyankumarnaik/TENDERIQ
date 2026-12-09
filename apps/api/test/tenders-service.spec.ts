import { NotFoundException } from '@nestjs/common';
import { TendersService } from '../src/modules/tenders/tenders.service';

describe('TendersService Discovery, Comparison & CSV Export', () => {
  it('throws NotFoundException when tender does not exist', async () => {
    const prisma: any = { tender: { findFirst: jest.fn().mockResolvedValue(null) } };
    const service = new TendersService(prisma);
    await expect(service.getByIdOrSlug('non-existent')).rejects.toThrow(NotFoundException);
  });

  it('returns Not Disclosed for missing fields in side-by-side comparison', async () => {
    const prisma: any = {
      tender: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 't1',
            referenceNumber: 'REF-1',
            title: 'Sample Tender',
            issuingAuthorityName: null,
            state: null,
            category: null,
            estimatedValue: null,
            emdAmount: null,
            tenderFee: null,
            closingDate: null,
            contractDurationDays: null,
            requirements: [{ isMandatory: true, minTurnoverInr: 25000000 }],
            _count: { corrigenda: 1, documents: 2 },
            isDemo: true,
          },
        ]),
      },
    };
    const service = new TendersService(prisma);
    const compared = await service.compareTenders(['t1']);

    expect(compared[0].issuingAuthorityName).toBe('Not Disclosed');
    expect(compared[0].state).toBe('Not Disclosed');
    expect(compared[0].minTurnoverRequired).toBe(25000000);
    expect(compared[0].isDemo).toBe(true);
  });

  it('escapes quotes properly in CSV export', async () => {
    const prisma: any = {
      tender: {
        findMany: jest.fn().mockResolvedValue([
          {
            referenceNumber: 'NIT/01',
            title: 'Supply of "Smart" Meters',
            issuingAuthorityName: 'Power Corp',
            state: 'Karnataka',
            category: { name: 'Electrical' },
            estimatedValue: 500000,
            emdAmount: null,
            closingDate: null,
            source: { name: 'Manual' },
            officialSourceUrl: 'https://eprocure.gov.in/',
            isDemo: false,
          },
        ]),
        count: jest.fn().mockResolvedValue(1),
      },
    };
    const service = new TendersService(prisma);
    const csv = await service.exportCsv({});
    expect(csv).toContain('"Supply of ""Smart"" Meters"');
    expect(csv).toContain('"Not Disclosed"');
  });
});
