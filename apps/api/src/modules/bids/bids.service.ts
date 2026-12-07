import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as XLSX from 'xlsx';
import { ApprovalStatus, ScenarioType, PricingMode } from '@tenderiq/database';
import { calculateSmartBid, round2 } from '@tenderiq/utils';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class BidsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listWorkspaces(organizationId: string) {
    return this.prisma.bidWorkspace.findMany({
      where: { organizationId },
      orderBy: { updatedAt: 'desc' },
      include: {
        tender: {
          select: {
            id: true,
            referenceNumber: true,
            slug: true,
            title: true,
            closingDate: true,
            estimatedValue: true,
            emdAmount: true,
            hasCorrigendum: true,
            isDemo: true,
          },
        },
        _count: { select: { tasks: true, boqItems: true, proposals: true } },
      },
    });
  }

  async createWorkspace(
    organizationId: string,
    userId: string,
    body: { tenderId: string; title?: string; priority?: string; internalDeadline?: string },
  ) {
    const tender = await this.prisma.tender.findUnique({ where: { id: body.tenderId } });
    if (!tender) throw new NotFoundException('Tender not found');

    const existing = await this.prisma.bidWorkspace.findFirst({
      where: { organizationId, tenderId: body.tenderId },
    });
    if (existing) return this.getWorkspace(organizationId, existing.id);

    const workspace = await this.prisma.bidWorkspace.create({
      data: {
        organizationId,
        tenderId: body.tenderId,
        title: body.title || tender.title,
        priority: body.priority || 'MEDIUM',
        internalDeadline: body.internalDeadline ? new Date(body.internalDeadline) : tender.closingDate,
        stageCode: 'UNDER_REVIEW',
      },
    });

    await this.audit.logActivity({
      organizationId,
      userId,
      entityType: 'BidWorkspace',
      entityId: workspace.id,
      action: 'CREATED',
      summary: `Created bid workspace for ${tender.referenceNumber}`,
    });

    return this.getWorkspace(organizationId, workspace.id);
  }

  async getWorkspace(organizationId: string, id: string) {
    const ws = await this.prisma.bidWorkspace.findFirst({
      where: { id, organizationId },
      include: {
        tender: { include: { requirements: true, documents: true, corrigenda: true } },
        calculations: { include: { scenarios: true }, orderBy: { createdAt: 'desc' } },
        boqItems: { orderBy: { sortOrder: 'asc' } },
        proposals: { include: { versions: { orderBy: { versionNumber: 'desc' } } } },
        checklists: { include: { items: { orderBy: { createdAt: 'asc' } } } },
        tasks: { include: { assignments: true }, orderBy: { createdAt: 'desc' } },
        comments: {
          include: { author: { select: { email: true, profile: { select: { fullName: true } } } } },
          orderBy: { createdAt: 'desc' },
        },
        approvals: { orderBy: { createdAt: 'desc' } },
      },
    });
    if (!ws) throw new NotFoundException('Bid workspace not found');
    return ws;
  }

  async updateStage(organizationId: string, userId: string, id: string, stageCode: string, officialBidStatus?: string) {
    const ws = await this.prisma.bidWorkspace.findFirst({ where: { id, organizationId } });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    const updated = await this.prisma.bidWorkspace.update({
      where: { id },
      data: {
        stageCode,
        ...(officialBidStatus ? { officialBidStatus, statusEntryMethod: 'MANUAL' } : {}),
      },
    });

    await this.audit.logActivity({
      organizationId,
      userId,
      entityType: 'BidWorkspace',
      entityId: id,
      action: 'STAGE_CHANGED',
      summary: `Moved bid workspace to stage ${stageCode}`,
    });
    return updated;
  }

  async saveCalculation(
    organizationId: string,
    workspaceId: string,
    input: {
      name: string;
      scenarioType: ScenarioType;
      pricingMode: PricingMode;
      materialCost: number;
      labourCost: number;
      equipmentCost: number;
      transportationCost: number;
      subcontractorCost: number;
      adminExpenses: number;
      insuranceCost: number;
      financingCost: number;
      overheadPct: number;
      contingencyPct: number;
      taxPct: number;
      profitPct: number;
    },
  ) {
    const ws = await this.prisma.bidWorkspace.findFirst({ where: { id: workspaceId, organizationId } });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    const computed = calculateSmartBid(input);

    // Generate sensitivity matrix for material/labour cost swings
    const sensitivityCases = [
      { label: 'Material +10%', matDelta: 10, labDelta: 0, delay: 0 },
      { label: 'Labour +10%', matDelta: 0, labDelta: 10, delay: 0 },
      { label: 'Optimistic (-5% Material)', matDelta: -5, labDelta: 0, delay: 0 },
      { label: 'Conservative (+10% Mat & Lab)', matDelta: 10, labDelta: 10, delay: 15 },
    ].map((c) => {
      const res = calculateSmartBid({
        ...input,
        materialCost: input.materialCost * (1 + c.matDelta / 100),
        labourCost: input.labourCost * (1 + c.labDelta / 100),
      });
      return {
        label: c.label,
        materialDeltaPct: c.matDelta,
        labourDeltaPct: c.labDelta,
        delayDays: c.delay,
        resultingTotalCost: res.totalEstimatedCost,
        resultingBidAmount: res.finalEstimatedBidAmount,
        resultingProfit: res.estimatedProfit,
      };
    });

    const calc = await this.prisma.bidCalculation.create({
      data: {
        bidWorkspaceId: workspaceId,
        ...input,
        directCost: computed.directCost,
        indirectCost: computed.indirectCost,
        totalEstimatedCost: computed.totalEstimatedCost,
        contingencyAmount: computed.contingencyAmount,
        estimatedProfit: computed.estimatedProfit,
        suggestedInternalQuote: computed.suggestedInternalQuotation,
        applicableTaxAmount: computed.applicableTaxAmount,
        finalEstimatedBidAmount: computed.finalEstimatedBidAmount,
        scenarios: {
          create: sensitivityCases,
        },
      },
      include: { scenarios: true },
    });

    await this.prisma.bidWorkspace.update({
      where: { id: workspaceId },
      data: { estimatedBidAmount: computed.finalEstimatedBidAmount },
    });

    return calc;
  }

  async addBoqItem(
    organizationId: string,
    workspaceId: string,
    body: {
      itemCode?: string;
      description: string;
      unit: string;
      quantity: number;
      materialRate?: number;
      labourRate?: number;
      unitRate?: number;
      taxPct?: number;
    },
  ) {
    const ws = await this.prisma.bidWorkspace.findFirst({ where: { id: workspaceId, organizationId } });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    const mat = body.materialRate ?? 0;
    const lab = body.labourRate ?? 0;
    const unitRate = body.unitRate && body.unitRate > 0 ? body.unitRate : mat + lab;
    const taxPct = body.taxPct ?? 18;
    const lineSubtotal = round2(body.quantity * unitRate);
    const lineTotalWithTax = round2(lineSubtotal * (1 + taxPct / 100));

    return this.prisma.bOQItem.create({
      data: {
        bidWorkspaceId: workspaceId,
        itemCode: body.itemCode,
        description: body.description,
        unit: body.unit,
        quantity: body.quantity,
        materialRate: mat,
        labourRate: lab,
        unitRate,
        taxPct,
        lineSubtotal,
        lineTotalWithTax,
      },
    });
  }

  async importBoqSpreadsheet(organizationId: string, workspaceId: string, buffer: Buffer) {
    const ws = await this.prisma.bidWorkspace.findFirst({ where: { id: workspaceId, organizationId } });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    const wb = XLSX.read(buffer, { type: 'buffer' });
    const firstSheet = wb.Sheets[wb.SheetNames[0]];
    if (!firstSheet) throw new BadRequestException('Spreadsheet contains no sheets');

    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);
    let imported = 0;

    for (let idx = 0; idx < rows.length; idx++) {
      const r = rows[idx];
      const desc = String(r['Description'] || r['description'] || r['Item'] || '').trim();
      if (!desc) continue;
      const qty = Number(r['Quantity'] || r['quantity'] || r['Qty'] || 1);
      const unit = String(r['Unit'] || r['unit'] || 'Nos');
      const mat = Number(r['MaterialRate'] || r['materialRate'] || 0);
      const lab = Number(r['LabourRate'] || r['labourRate'] || 0);
      const rate = Number(r['UnitRate'] || r['Rate'] || r['rate'] || mat + lab || 0);
      const taxPct = Number(r['TaxPct'] || r['GST'] || 18);
      const sub = round2(qty * rate);
      const tot = round2(sub * (1 + taxPct / 100));

      await this.prisma.bOQItem.create({
        data: {
          bidWorkspaceId: workspaceId,
          itemCode: String(r['ItemCode'] || r['Code'] || `BOQ-${idx + 1}`),
          description: desc,
          unit,
          quantity: qty,
          materialRate: mat,
          labourRate: lab,
          unitRate: rate,
          taxPct,
          lineSubtotal: sub,
          lineTotalWithTax: tot,
          isOriginalTemplate: true,
          sortOrder: idx + 1,
        },
      });
      imported++;
    }
    return { imported };
  }

  async exportBoqXlsx(organizationId: string, workspaceId: string): Promise<Buffer> {
    const ws = await this.prisma.bidWorkspace.findFirst({
      where: { id: workspaceId, organizationId },
      include: { boqItems: { orderBy: { sortOrder: 'asc' } } },
    });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    const data = ws.boqItems.map((item) => ({
      ItemCode: item.itemCode || '',
      Description: item.description,
      Unit: item.unit,
      Quantity: Number(item.quantity),
      MaterialRate: Number(item.materialRate),
      LabourRate: Number(item.labourRate),
      UnitRate: Number(item.unitRate),
      TaxPct: Number(item.taxPct),
      LineSubtotal: Number(item.lineSubtotal),
      LineTotalWithTax: Number(item.lineTotalWithTax),
    }));

    const wb = XLSX.utils.book_new();
    const sheet = XLSX.utils.json_to_sheet(data);
    XLSX.utils.book_append_sheet(wb, sheet, 'BOQ');
    return XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer;
  }

  async generateComplianceChecklist(organizationId: string, workspaceId: string) {
    const ws = await this.prisma.bidWorkspace.findFirst({
      where: { id: workspaceId, organizationId },
      include: {
        tender: { include: { requirements: true } },
        checklists: true,
      },
    });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    const checklist =
      ws.checklists[0] ??
      (await this.prisma.complianceChecklist.create({
        data: {
          bidWorkspaceId: workspaceId,
          title: `Compliance Checklist — ${ws.tender.referenceNumber}`,
        },
      }));

    const baseItems = [
      { category: 'REGISTRATION', title: 'GST Registration & PAN Copy', clauseReference: 'Statutory KYC' },
      { category: 'EMD', title: 'Earnest Money Deposit / Exemption Proof', clauseReference: 'NIT Financial Terms' },
      { category: 'BOQ', title: 'Priced Bill of Quantities (BOQ) Verification', clauseReference: 'Commercial Envelope' },
      { category: 'SIGNATURE', title: 'Authorized Signatory & DSC Readiness Check', clauseReference: 'Submission Procedure' },
    ];

    const reqItems = ws.tender.requirements.map((r) => ({
      requirementId: r.id,
      category: r.category,
      title: r.title,
      clauseReference: [r.sourceDocument, r.sourceSection, r.sourcePage ? `p.${r.sourcePage}` : null]
        .filter(Boolean)
        .join(' | '),
    }));

    const existingCount = await this.prisma.complianceItem.count({ where: { checklistId: checklist.id } });
    if (existingCount === 0) {
      await this.prisma.complianceItem.createMany({
        data: [...reqItems, ...baseItems].map((item) => ({
          checklistId: checklist.id,
          ...item,
          status: 'PENDING',
        })),
      });
    }

    return this.prisma.complianceChecklist.findUnique({
      where: { id: checklist.id },
      include: { items: { orderBy: { createdAt: 'asc' } } },
    });
  }

  async updateComplianceItem(
    organizationId: string,
    itemId: string,
    body: { status?: string; vaultDocumentId?: string; notes?: string; isApproved?: boolean },
  ) {
    const item = await this.prisma.complianceItem.findUnique({
      where: { id: itemId },
      include: { checklist: { include: { bidWorkspace: true } } },
    });
    if (!item || item.checklist.bidWorkspace.organizationId !== organizationId) {
      throw new NotFoundException('Compliance item not found');
    }
    return this.prisma.complianceItem.update({
      where: { id: itemId },
      data: body,
    });
  }

  async createProposalDraft(
    organizationId: string,
    workspaceId: string,
    userId: string,
    body: { title: string; proposalType: string },
  ) {
    const ws = await this.prisma.bidWorkspace.findFirst({
      where: { id: workspaceId, organizationId },
      include: {
        tender: { include: { requirements: true } },
        organization: {
          include: {
            businessProfile: {
              include: { certifications: true, projects: true, financials: true },
            },
          },
        },
      },
    });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    const bp = ws.organization.businessProfile;
    const sections = [
      {
        heading: '1. Tender Reference & Compliance Notice',
        body: `Prepared for Tender: ${ws.tender.title} (${ws.tender.referenceNumber}).\nIssuing Authority: ${ws.tender.issuingAuthorityName || 'Not Disclosed'}.\nNOTE: Draft generated from verified/stored company profile fields only. Human review and signature authorization are mandatory prior to submission.`,
      },
      {
        heading: '2. Organization Overview (From Stored Profile)',
        body: bp
          ? `Legal/Business Name: ${bp.businessName}\nBusiness Type: ${bp.businessType}\nRegistered Location: ${bp.registeredLocation}\nExperience: ${bp.yearsOfExperience ?? 'Not Disclosed'} years\nTechnical Capabilities: ${bp.technicalCapabilities || 'Not Disclosed'}`
          : 'Business profile incomplete — populate Business Profile before finalizing proposal.',
      },
      {
        heading: '3. Scope & Technical Approach',
        body: `Scope of Work Reference:\n${ws.tender.scopeOfWork || ws.tender.description || 'Refer to official NIT scope.'}\n\n[Insert bidder-specific methodology, resource deployment schedule, and quality assurance plan here.]`,
      },
      {
        heading: '4. Recorded Certifications & Past Projects',
        body: bp
          ? [
              ...bp.certifications.map((c) => `- Certification: ${c.name} (${c.verificationStatus})`),
              ...bp.projects.map(
                (p) => `- Project: ${p.projectTitle} for ${p.clientName} (${p.verificationStatus})`,
              ),
            ].join('\n') || 'No certifications or past projects recorded yet.'
          : 'No profile records.',
      },
    ];

    return this.prisma.proposal.create({
      data: {
        bidWorkspaceId: workspaceId,
        title: body.title,
        proposalType: body.proposalType || 'TECHNICAL',
        isHumanReviewed: false,
        approvalStatus: ApprovalStatus.PENDING,
        versions: {
          create: {
            versionNumber: 1,
            sections: sections as unknown as object,
            aiGenerated: true,
            createdById: userId,
            changeNote: 'Initial structured draft from stored profile and tender metadata',
          },
        },
      },
      include: { versions: true },
    });
  }

  async approveProposalReview(organizationId: string, proposalId: string, userId: string, status: ApprovalStatus) {
    const prop = await this.prisma.proposal.findUnique({
      where: { id: proposalId },
      include: { bidWorkspace: true },
    });
    if (!prop || prop.bidWorkspace.organizationId !== organizationId) {
      throw new NotFoundException('Proposal not found');
    }
    return this.prisma.proposal.update({
      where: { id: proposalId },
      data: {
        isHumanReviewed: true,
        approvalStatus: status,
        reviewedByUserId: userId,
        reviewedAt: new Date(),
      },
    });
  }

  async createTask(
    organizationId: string,
    workspaceId: string,
    userId: string,
    body: { title: string; description?: string; priority?: string; dueDate?: string; assigneeIds?: string[] },
  ) {
    const ws = await this.prisma.bidWorkspace.findFirst({ where: { id: workspaceId, organizationId } });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    return this.prisma.task.create({
      data: {
        organizationId,
        bidWorkspaceId: workspaceId,
        title: body.title,
        description: body.description,
        priority: body.priority || 'MEDIUM',
        dueDate: body.dueDate ? new Date(body.dueDate) : undefined,
        createdById: userId,
        ...(body.assigneeIds?.length
          ? { assignments: { create: body.assigneeIds.map((uid) => ({ userId: uid })) } }
          : {}),
      },
    });
  }

  async addComment(organizationId: string, workspaceId: string, userId: string, body: string) {
    const ws = await this.prisma.bidWorkspace.findFirst({ where: { id: workspaceId, organizationId } });
    if (!ws) throw new NotFoundException('Bid workspace not found');

    return this.prisma.comment.create({
      data: {
        bidWorkspaceId: workspaceId,
        authorId: userId,
        body,
      },
      include: { author: { select: { email: true, profile: { select: { fullName: true } } } } },
    });
  }
}
