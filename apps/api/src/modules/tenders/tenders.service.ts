import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma, TenderStatus } from '@tenderiq/database';
import { PrismaService } from '../../common/prisma.module';

@Injectable()
export class TendersService {
  constructor(private readonly prisma: PrismaService) {}

  async search(params: {
    q?: string;
    semantic?: boolean;
    state?: string;
    district?: string;
    category?: string;
    department?: string;
    governmentLevel?: string;
    status?: string;
    minValue?: number;
    maxValue?: number;
    maxEmd?: number;
    hasCorrigendum?: boolean;
    closingBefore?: string;
    closingAfter?: string;
    sortBy?: 'closingDate' | 'publicationDate' | 'estimatedValue' | 'relevance';
    sortOrder?: 'asc' | 'desc';
    page?: number;
    limit?: number;
  }) {
    const page = Math.max(1, params.page ?? 1);
    const limit = Math.min(100, Math.max(1, params.limit ?? 20));
    const skip = (page - 1) * limit;

    const where: Prisma.TenderWhereInput = {};

    if (params.q && params.q.trim()) {
      const term = params.q.trim();
      where.OR = [
        { title: { contains: term, mode: 'insensitive' } },
        { referenceNumber: { contains: term, mode: 'insensitive' } },
        { description: { contains: term, mode: 'insensitive' } },
        { issuingAuthorityName: { contains: term, mode: 'insensitive' } },
        { departmentName: { contains: term, mode: 'insensitive' } },
        { keywords: { has: term } },
      ];
    }

    if (params.state) where.state = { equals: params.state, mode: 'insensitive' };
    if (params.district) where.district = { contains: params.district, mode: 'insensitive' };
    if (params.department) where.departmentName = { contains: params.department, mode: 'insensitive' };
    if (params.governmentLevel) where.governmentLevel = params.governmentLevel;
    if (params.status) {
      where.status = params.status as TenderStatus;
    } else {
      where.status = { in: [TenderStatus.ACTIVE, TenderStatus.CORRIGENDUM_ISSUED] };
    }

    if (params.category) {
      where.category = { slug: params.category };
    }
    if (params.minValue !== undefined || params.maxValue !== undefined) {
      where.estimatedValue = {
        ...(params.minValue !== undefined ? { gte: params.minValue } : {}),
        ...(params.maxValue !== undefined ? { lte: params.maxValue } : {}),
      };
    }
    if (params.maxEmd !== undefined) {
      where.emdAmount = { lte: params.maxEmd };
    }
    if (params.hasCorrigendum !== undefined) {
      where.hasCorrigendum = params.hasCorrigendum;
    }
    if (params.closingBefore || params.closingAfter) {
      where.closingDate = {
        ...(params.closingAfter ? { gte: new Date(params.closingAfter) } : {}),
        ...(params.closingBefore ? { lte: new Date(params.closingBefore) } : {}),
      };
    }

    const orderBy: Prisma.TenderOrderByWithRelationInput = {};
    const order = params.sortOrder === 'desc' ? 'desc' : 'asc';
    if (params.sortBy === 'estimatedValue') {
      orderBy.estimatedValue = params.sortOrder ?? 'desc';
    } else if (params.sortBy === 'publicationDate') {
      orderBy.publicationDate = params.sortOrder ?? 'desc';
    } else {
      orderBy.closingDate = order;
    }

    const [items, total] = await Promise.all([
      this.prisma.tender.findMany({
        where,
        skip,
        take: limit,
        orderBy,
        include: {
          category: { select: { id: true, name: true, slug: true } },
          source: { select: { id: true, code: true, name: true, baseUrl: true } },
          _count: { select: { corrigenda: true, documents: true, requirements: true } },
        },
      }),
      this.prisma.tender.count({ where }),
    ]);

    return {
      items,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async getByIdOrSlug(idOrSlug: string) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
    const tender = await this.prisma.tender.findFirst({
      where: isUuid ? { id: idOrSlug } : { slug: idOrSlug },
      include: {
        category: true,
        source: true,
        department: true,
        authority: true,
        documents: {
          select: {
            id: true,
            title: true,
            documentType: true,
            fileName: true,
            mimeType: true,
            fileSizeBytes: true,
            officialDocUrl: true,
            extractionStatus: true,
            pageCount: true,
            createdAt: true,
          },
        },
        requirements: { orderBy: [{ isMandatory: 'desc' }, { category: 'asc' }] },
        corrigenda: { orderBy: { publishedAt: 'desc' } },
        versions: { orderBy: { versionNumber: 'desc' }, take: 5 },
      },
    });
    if (!tender) throw new NotFoundException('Tender not found');
    return tender;
  }

  async listCategories() {
    return this.prisma.tenderCategory.findMany({
      orderBy: { sortOrder: 'asc' },
      include: { _count: { select: { tenders: true } } },
    });
  }

  async listStatesAndDepartments() {
    const [states, departments] = await Promise.all([
      this.prisma.tender.groupBy({
        by: ['state'],
        where: { state: { not: null } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
      }),
      this.prisma.tender.groupBy({
        by: ['departmentName'],
        where: { departmentName: { not: null } },
        _count: { id: true },
        orderBy: { _count: { id: 'desc' } },
      }),
    ]);
    return {
      states: states.map((s) => ({ state: s.state, count: s._count.id })),
      departments: departments.map((d) => ({ departmentName: d.departmentName, count: d._count.id })),
    };
  }

  async compareTenders(tenderIds: string[]) {
    const tenders = await this.prisma.tender.findMany({
      where: { id: { in: tenderIds.slice(0, 5) } },
      include: {
        category: { select: { name: true } },
        requirements: true,
        _count: { select: { corrigenda: true, documents: true } },
      },
    });
    return tenders.map((t) => ({
      id: t.id,
      referenceNumber: t.referenceNumber,
      title: t.title,
      issuingAuthorityName: t.issuingAuthorityName ?? 'Not Disclosed',
      state: t.state ?? 'Not Disclosed',
      category: t.category?.name ?? 'Not Disclosed',
      estimatedValue: t.estimatedValue ? Number(t.estimatedValue) : null,
      emdAmount: t.emdAmount ? Number(t.emdAmount) : null,
      tenderFee: t.tenderFee ? Number(t.tenderFee) : null,
      closingDate: t.closingDate,
      contractDurationDays: t.contractDurationDays,
      mandatoryRequirementsCount: t.requirements.filter((r) => r.isMandatory).length,
      minTurnoverRequired: t.requirements.reduce(
        (max, r) => (r.minTurnoverInr && Number(r.minTurnoverInr) > max ? Number(r.minTurnoverInr) : max),
        0,
      ),
      corrigendaCount: t._count.corrigenda,
      documentsCount: t._count.documents,
      isDemo: t.isDemo,
    }));
  }

  async exportCsv(query: Parameters<TendersService['search']>[0]): Promise<string> {
    const { items } = await this.search({ ...query, page: 1, limit: 100 });
    const header = [
      'Reference Number',
      'Title',
      'Authority',
      'State',
      'Category',
      'Estimated Value (INR)',
      'EMD (INR)',
      'Closing Date',
      'Source',
      'Official URL',
      'Is Demo',
    ].join(',');

    const esc = (v: unknown) => `"${String(v ?? 'Not Disclosed').replace(/"/g, '""')}"`;
    const rows = items.map((t) =>
      [
        esc(t.referenceNumber),
        esc(t.title),
        esc(t.issuingAuthorityName),
        esc(t.state),
        esc(t.category?.name),
        esc(t.estimatedValue ? Number(t.estimatedValue) : 'Not Disclosed'),
        esc(t.emdAmount ? Number(t.emdAmount) : 'Not Disclosed'),
        esc(t.closingDate?.toISOString()),
        esc(t.source.name),
        esc(t.officialSourceUrl),
        esc(t.isDemo),
      ].join(','),
    );
    return [header, ...rows].join('\n');
  }

  async saveTender(userId: string, organizationId: string | undefined, tenderId: string, notes?: string) {
    const tender = await this.prisma.tender.findUnique({ where: { id: tenderId } });
    if (!tender) throw new NotFoundException('Tender not found');
    return this.prisma.savedTender.upsert({
      where: { userId_tenderId: { userId, tenderId } },
      update: { notes },
      create: { userId, organizationId, tenderId, notes },
    });
  }

  async unsaveTender(userId: string, tenderId: string) {
    await this.prisma.savedTender.deleteMany({ where: { userId, tenderId } });
    return { removed: true };
  }

  async listSavedTenders(userId: string) {
    return this.prisma.savedTender.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        tender: {
          include: { category: { select: { name: true, slug: true } } },
        },
      },
    });
  }

  async listSavedSearches(userId: string) {
    return this.prisma.savedSearch.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createSavedSearch(
    userId: string,
    organizationId: string | undefined,
    body: { name: string; queryParams: Record<string, unknown>; alertsEnabled?: boolean; alertFrequency?: string },
  ) {
    return this.prisma.savedSearch.create({
      data: {
        userId,
        organizationId,
        name: body.name,
        queryParams: body.queryParams as object,
        alertsEnabled: body.alertsEnabled ?? true,
        alertFrequency: body.alertFrequency ?? 'DAILY',
      },
    });
  }

  async deleteSavedSearch(userId: string, id: string) {
    await this.prisma.savedSearch.deleteMany({ where: { id, userId } });
    return { deleted: true };
  }

  async listAwards(params: { category?: string; state?: string; limit?: number }) {
    return this.prisma.tenderAward.findMany({
      where: {
        ...(params.category ? { categoryName: { contains: params.category, mode: 'insensitive' } } : {}),
        ...(params.state ? { workLocation: { contains: params.state, mode: 'insensitive' } } : {}),
      },
      take: Math.min(50, params.limit ?? 20),
      orderBy: { awardDate: 'desc' },
    });
  }
}
