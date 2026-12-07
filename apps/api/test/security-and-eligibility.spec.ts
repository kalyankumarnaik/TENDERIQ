import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Reflector } from '@nestjs/core';
import { JwtAuthGuard, TenantGuard } from '../src/common/guards/auth.guards';
import { AiService } from '../src/modules/ai/ai.service';
import { EligibilityMatchStatus, UserRoleCode } from '@tenderiq/database';

describe('Security, Tenant Isolation & Eligibility Guard Tests', () => {
  it('blocks cross-tenant access when user is not a member of requested x-organization-id', async () => {
    const jwtService = {
      verifyAsync: jest.fn().mockResolvedValue({
        sub: 'user-1',
        email: 'a@test.com',
        role: UserRoleCode.ORG_ADMIN,
        orgId: 'org-A',
      }),
    } as unknown as JwtService;

    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector;

    const prisma = {
      organizationMember: {
        findUnique: jest.fn().mockResolvedValue(null),
      },
    } as any;

    const guard = new JwtAuthGuard(jwtService, reflector, prisma);
    const mockCtx: any = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({
          headers: {
            authorization: 'Bearer valid.jwt.token',
            'x-organization-id': 'org-B',
          },
        }),
      }),
    };

    await expect(guard.canActivate(mockCtx)).rejects.toThrow(ForbiddenException);
  });

  it('rejects unauthenticated requests on protected routes', async () => {
    const guard = new JwtAuthGuard(
      {} as JwtService,
      { getAllAndOverride: jest.fn().mockReturnValue(false) } as unknown as Reflector,
      {} as any,
    );
    const mockCtx: any = {
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({ getRequest: () => ({ headers: {} }) }),
    };
    await expect(guard.canActivate(mockCtx)).rejects.toThrow(UnauthorizedException);
  });

  it('requires active organization workspace in TenantGuard', () => {
    const guard = new TenantGuard();
    const ctxNoOrg: any = {
      switchToHttp: () => ({ getRequest: () => ({ user: { userId: 'u1' } }) }),
    };
    expect(() => guard.canActivate(ctxNoOrg)).toThrow(ForbiddenException);
  });

  it('never hides mandatory eligibility failures behind suitability score', async () => {
    const mockPrisma: any = {
      tender: {
        findUnique: jest.fn().mockResolvedValue({
          id: 't1',
          officialSourceUrl: 'https://eprocure.gov.in/',
          requirements: [
            {
              id: 'r1',
              category: 'FINANCIAL',
              title: 'Min Turnover 10 Cr',
              description: 'Minimum 10 Cr',
              isMandatory: true,
              minTurnoverInr: 100000000,
              minExperience: null,
              sourceDocument: 'NIT',
              sourcePage: 4,
              sourceSection: '3.1',
            },
            {
              id: 'r2',
              category: 'REGISTRATION',
              title: 'GST Registration',
              description: 'GSTIN required',
              isMandatory: true,
              minTurnoverInr: null,
              minExperience: null,
              sourceDocument: 'NIT',
              sourcePage: 2,
              sourceSection: '2.1',
            },
          ],
        }),
      },
      businessProfile: {
        findUnique: jest.fn().mockResolvedValue({
          financials: [{ financialYear: '2024-25', annualTurnoverInr: 20000000 }],
          registrations: [{ registrationType: 'GST', registrationNumber: '29ABCDE1234F1Z5' }],
          certifications: [],
          projects: [],
          yearsOfExperience: 5,
        }),
      },
      eligibilityAssessment: {
        create: jest.fn().mockImplementation(async ({ data }) => ({
          id: 'assess-1',
          ...data,
          results: data.results.create,
        })),
      },
    };
    const mockAudit: any = { log: jest.fn() };
    const aiService = new AiService(mockPrisma, mockAudit);
    const res = await aiService.evaluateEligibility('t1', 'org-1', 'user-1');

    expect(res.overallStatus).toBe('LIKELY_INELIGIBLE');
    expect(res.mandatoryFailures).toBe(1);
    expect(res.suitabilityScore).toBe(50);
    expect(res.results[0].status).toBe(EligibilityMatchStatus.DOES_NOT_MEET);
    expect(res.results[1].status).toBe(EligibilityMatchStatus.MEETS);
  });
});
