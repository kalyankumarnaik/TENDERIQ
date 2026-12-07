import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { UserRoleCode, VerificationStatus } from '@tenderiq/database';
import { slugify } from '@tenderiq/utils';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';

@Injectable()
export class OrganizationsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async listUserOrganizations(userId: string) {
    return this.prisma.organizationMember.findMany({
      where: { userId, isActive: true },
      include: {
        organization: {
          include: { businessProfile: true },
        },
      },
    });
  }

  async createOrganization(userId: string, name: string) {
    const slug = `${slugify(name) || 'org'}-${crypto.randomBytes(3).toString('hex')}`;
    const org = await this.prisma.organization.create({
      data: {
        name,
        slug,
        members: {
          create: {
            userId,
            role: UserRoleCode.ORG_ADMIN,
          },
        },
      },
    });
    await this.audit.log({
      organizationId: org.id,
      actorId: userId,
      action: 'ORG_CREATED',
      resourceType: 'Organization',
      resourceId: org.id,
    });
    return org;
  }

  async getBusinessProfile(organizationId: string) {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { organizationId },
      include: {
        registrations: true,
        certifications: true,
        financials: { orderBy: { financialYear: 'desc' } },
        projects: { orderBy: { completionDate: 'desc' } },
      },
    });
    return profile;
  }

  async upsertBusinessProfile(
    organizationId: string,
    userId: string,
    data: {
      businessName: string;
      businessType: string;
      industry: string;
      registeredLocation: string;
      operatingLocations?: string[];
      yearEstablished?: number;
      annualTurnoverInr?: number;
      employeeCount?: number;
      yearsOfExperience?: number;
      servicesOffered?: string[];
      productCategories?: string[];
      preferredCategories?: string[];
      preferredStates?: string[];
      preferredMinValue?: number;
      preferredMaxValue?: number;
      technicalCapabilities?: string;
      equipmentSummary?: string;
      workforceSummary?: string;
      contactEmail?: string;
      contactPhone?: string;
      websiteUrl?: string;
      isMarketplaceListed?: boolean;
      gstNumber?: string;
      panNumber?: string;
      udyamNumber?: string;
    },
  ) {
    const {
      annualTurnoverInr,
      gstNumber,
      panNumber,
      udyamNumber,
      ...profileFields
    } = data;

    const profile = await this.prisma.businessProfile.upsert({
      where: { organizationId },
      update: {
        ...profileFields,
      },
      create: {
        organizationId,
        ...profileFields,
        operatingLocations: profileFields.operatingLocations ?? [],
        servicesOffered: profileFields.servicesOffered ?? [],
        productCategories: profileFields.productCategories ?? [],
        preferredCategories: profileFields.preferredCategories ?? [],
        preferredStates: profileFields.preferredStates ?? [],
        verificationStatus: VerificationStatus.SELF_DECLARED,
      },
    });

    if (annualTurnoverInr !== undefined) {
      await this.prisma.financialProfile.upsert({
        where: {
          businessProfileId_financialYear: {
            businessProfileId: profile.id,
            financialYear: '2024-25',
          },
        },
        update: { annualTurnoverInr },
        create: {
          businessProfileId: profile.id,
          financialYear: '2024-25',
          annualTurnoverInr,
          verificationStatus: VerificationStatus.SELF_DECLARED,
        },
      });
    }

    const regEntries = [
      { type: 'GST', val: gstNumber },
      { type: 'PAN', val: panNumber },
      { type: 'UDYAM', val: udyamNumber },
    ];
    for (const reg of regEntries) {
      if (reg.val && reg.val.trim()) {
        const existing = await this.prisma.businessRegistration.findFirst({
          where: { businessProfileId: profile.id, registrationType: reg.type },
        });
        if (existing) {
          await this.prisma.businessRegistration.update({
            where: { id: existing.id },
            data: { registrationNumber: reg.val.trim() },
          });
        } else {
          await this.prisma.businessRegistration.create({
            data: {
              businessProfileId: profile.id,
              registrationType: reg.type,
              registrationNumber: reg.val.trim(),
              verificationStatus: VerificationStatus.SELF_DECLARED,
            },
          });
        }
      }
    }

    await this.audit.log({
      organizationId,
      actorId: userId,
      action: 'BUSINESS_PROFILE_UPSERTED',
      resourceType: 'BusinessProfile',
      resourceId: profile.id,
    });

    return this.getBusinessProfile(organizationId);
  }

  async addCertification(
    organizationId: string,
    body: { name: string; issuer?: string; certificateNumber?: string; expiryDate?: string },
  ) {
    const profile = await this.prisma.businessProfile.findUnique({ where: { organizationId } });
    if (!profile) throw new BadRequestException('Complete business profile first');
    return this.prisma.businessCertification.create({
      data: {
        businessProfileId: profile.id,
        name: body.name,
        issuer: body.issuer,
        certificateNumber: body.certificateNumber,
        expiryDate: body.expiryDate ? new Date(body.expiryDate) : undefined,
        verificationStatus: VerificationStatus.SELF_DECLARED,
      },
    });
  }

  async addProjectExperience(
    organizationId: string,
    body: {
      projectTitle: string;
      clientName: string;
      clientType?: string;
      sector?: string;
      location?: string;
      contractValueInr?: number;
      scopeSummary?: string;
      completionDate?: string;
    },
  ) {
    const profile = await this.prisma.businessProfile.findUnique({ where: { organizationId } });
    if (!profile) throw new BadRequestException('Complete business profile first');
    return this.prisma.projectExperience.create({
      data: {
        businessProfileId: profile.id,
        projectTitle: body.projectTitle,
        clientName: body.clientName,
        clientType: body.clientType,
        sector: body.sector,
        location: body.location,
        contractValueInr: body.contractValueInr,
        scopeSummary: body.scopeSummary,
        completionDate: body.completionDate ? new Date(body.completionDate) : undefined,
        verificationStatus: VerificationStatus.SELF_DECLARED,
      },
    });
  }

  async listMembers(organizationId: string) {
    return this.prisma.organizationMember.findMany({
      where: { organizationId },
      include: {
        user: {
          select: {
            id: true,
            email: true,
            profile: { select: { fullName: true, designation: true } },
          },
        },
      },
      orderBy: { joinedAt: 'asc' },
    });
  }

  async inviteMember(
    organizationId: string,
    actorId: string,
    body: { email: string; role: UserRoleCode; department?: string },
  ) {
    const targetUser = await this.prisma.user.findUnique({
      where: { email: body.email.toLowerCase() },
    });
    if (!targetUser) {
      throw new NotFoundException('User must register on TenderIQ before joining an organization');
    }
    const member = await this.prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId, userId: targetUser.id } },
      update: { role: body.role, department: body.department, isActive: true },
      create: {
        organizationId,
        userId: targetUser.id,
        role: body.role,
        department: body.department,
        invitedBy: actorId,
      },
    });
    await this.audit.log({
      organizationId,
      actorId,
      action: 'ORG_MEMBER_ADDED',
      resourceType: 'OrganizationMember',
      resourceId: member.id,
      details: { targetEmail: body.email, role: body.role },
    });
    return member;
  }

  async updateMemberRole(organizationId: string, actorId: string, memberId: string, role: UserRoleCode) {
    const member = await this.prisma.organizationMember.findFirst({
      where: { id: memberId, organizationId },
    });
    if (!member) throw new NotFoundException('Member not found');
    if (member.userId === actorId && role !== UserRoleCode.ORG_ADMIN) {
      throw new ForbiddenException('Cannot demote your own admin role');
    }
    return this.prisma.organizationMember.update({
      where: { id: memberId },
      data: { role },
    });
  }
}
