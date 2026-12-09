import { ApprovalStatus } from '@tenderiq/database';
import { BidsService } from '../src/modules/bids/bids.service';

describe('BidsService BOQ & Proposal Review Gate', () => {
  it('computes BOQ line subtotal and tax totals accurately', async () => {
    const prisma: any = {
      bidWorkspace: { findFirst: jest.fn().mockResolvedValue({ id: 'ws-1', organizationId: 'org-1' }) },
      bOQItem: { create: jest.fn().mockImplementation(async ({ data }) => data) },
    };
    const service = new BidsService(prisma, { logActivity: jest.fn() } as any);

    const item = await service.addBoqItem('org-1', 'ws-1', {
      itemCode: 'B-1',
      description: 'CAT6 Cable',
      unit: 'Meters',
      quantity: 100,
      materialRate: 25,
      labourRate: 5,
      taxPct: 18,
    });

    expect(item.unitRate).toBe(30);
    expect(item.lineSubtotal).toBe(3000);
    expect(item.lineTotalWithTax).toBe(3540);
  });

  it('marks proposal as human-reviewed only after explicit review approval', async () => {
    const prisma: any = {
      proposal: {
        findUnique: jest.fn().mockResolvedValue({ id: 'prop-1', bidWorkspace: { organizationId: 'org-1' } }),
        update: jest.fn().mockImplementation(async ({ data }) => data),
      },
    };
    const service = new BidsService(prisma, {} as any);
    const updated = await service.approveProposalReview('org-1', 'prop-1', 'user-1', ApprovalStatus.APPROVED);

    expect(updated.isHumanReviewed).toBe(true);
    expect(updated.approvalStatus).toBe(ApprovalStatus.APPROVED);
  });
});
