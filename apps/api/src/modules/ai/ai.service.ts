import {
  BadGatewayException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { EligibilityMatchStatus } from '@tenderiq/database';
import { PrismaService } from '../../common/prisma.module';
import { AuditService } from '../../common/audit.service';
import { resolveRuntimeSecret } from '../../common/runtime-secrets';

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  private get aiServiceUrl() {
    return process.env.AI_SERVICE_URL || 'http://localhost:8000';
  }

  private get internalSecret() {
    return resolveRuntimeSecret('AI_SERVICE_SECRET');
  }

  private async checkMonthlyQuota(organizationId: string) {
    const sub = await this.prisma.subscription.findFirst({
      where: { organizationId, status: { in: ['ACTIVE', 'TRIALING'] } },
      include: { plan: true },
      orderBy: { createdAt: 'desc' },
    });
    const limit = sub?.plan.aiMonthlyQuota ?? 10;
    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const used = await this.prisma.aIUsageLog.count({
      where: { organizationId, createdAt: { gte: monthStart } },
    });

    if (used >= limit) {
      throw new ForbiddenException(
        `Monthly AI quota reached (${used}/${limit}). Upgrade your plan to continue AI operations.`,
      );
    }
    return { used, limit };
  }

  private async callAiService<T>(path: string, body: Record<string, unknown>): Promise<T> {
    try {
      const response = await fetch(`${this.aiServiceUrl}${path}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Internal-Service-Token': this.internalSecret,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(30000),
      });
      if (!response.ok) {
        const text = await response.text();
        throw new Error(`AI service HTTP ${response.status}: ${text}`);
      }
      return (await response.json()) as T;
    } catch (err) {
      throw new BadGatewayException(
        `AI service unavailable or returned an error (${(err as Error).message}). No synthetic analysis was generated.`,
      );
    }
  }

  async analyzeTender(tenderId: string, organizationId: string, userId: string) {
    await this.checkMonthlyQuota(organizationId);
    const tender = await this.prisma.tender.findUnique({
      where: { id: tenderId },
      include: { documents: true, requirements: true },
    });
    if (!tender) throw new NotFoundException('Tender not found');

    const sourceText =
      tender.documents
        .map((d) => d.extractedText)
        .filter(Boolean)
        .join('\n\n') ||
      [
        `Title: ${tender.title}`,
        `Reference: ${tender.referenceNumber}`,
        tender.description ? `Description: ${tender.description}` : '',
        tender.scopeOfWork ? `Scope: ${tender.scopeOfWork}` : '',
      ]
        .filter(Boolean)
        .join('\n');

    const start = Date.now();
    const result = await this.callAiService<{
      summary: Record<string, unknown>;
      extractedRequirements: Array<{
        category: string;
        title: string;
        description: string;
        isMandatory: boolean;
        minTurnoverInr?: number;
        minExperience?: number;
        sourcePage?: number;
        sourceSection?: string;
      }>;
      provider: string;
      modelVersion: string;
      inputTokens: number;
      outputTokens: number;
    }>('/tenders/summarize', {
      tenderId,
      title: tender.title,
      referenceNumber: tender.referenceNumber,
      text: sourceText,
    });

    await this.prisma.tender.update({
      where: { id: tenderId },
      data: {
        aiSummary: {
          ...result.summary,
          isAiGenerated: true,
          generatedAt: new Date().toISOString(),
          disclaimer: 'AI-generated summary. Always verify against official tender documents.',
        },
      },
    });

    if (result.extractedRequirements?.length && tender.requirements.length === 0) {
      await this.prisma.tenderRequirement.createMany({
        data: result.extractedRequirements.map((req) => ({
          tenderId,
          category: req.category || 'GENERAL',
          title: req.title,
          description: req.description,
          isMandatory: req.isMandatory ?? true,
          minTurnoverInr: req.minTurnoverInr,
          minExperience: req.minExperience,
          sourcePage: req.sourcePage,
          sourceSection: req.sourceSection,
          isAiExtracted: true,
        })),
      });
    }

    await this.prisma.aIUsageLog.create({
      data: {
        organizationId,
        userId,
        operation: 'SUMMARIZE',
        provider: result.provider || 'extractive',
        modelVersion: result.modelVersion || '1.0',
        inputTokens: result.inputTokens || 0,
        outputTokens: result.outputTokens || 0,
        latencyMs: Date.now() - start,
      },
    });

    return this.prisma.tender.findUnique({
      where: { id: tenderId },
      include: { requirements: true },
    });
  }

  /**
   * Explainable eligibility engine: evaluates every TenderRequirement against BusinessProfile.
   * Never hides mandatory eligibility failures behind an overall suitability score.
   */
  async evaluateEligibility(tenderId: string, organizationId: string, userId: string) {
    const tender = await this.prisma.tender.findUnique({
      where: { id: tenderId },
      include: { requirements: true },
    });
    if (!tender) throw new NotFoundException('Tender not found');

    const profile = await this.prisma.businessProfile.findUnique({
      where: { organizationId },
      include: {
        registrations: true,
        certifications: true,
        financials: { orderBy: { financialYear: 'desc' } },
        projects: true,
      },
    });

    const latestTurnover =
      profile?.financials && profile.financials.length > 0
        ? profile.financials.reduce((sum, f) => sum + Number(f.annualTurnoverInr), 0) /
          profile.financials.length
        : null;

    const evaluatedResults: Array<{
      requirementId?: string;
      requirementText: string;
      isMandatory: boolean;
      sourceReference?: string;
      profileEvidence?: string;
      status: EligibilityMatchStatus;
      missingInfo?: string;
      recommendedAction?: string;
    }> = [];

    const requirements =
      tender.requirements.length > 0
        ? tender.requirements
        : [
            {
              id: undefined,
              category: 'REGISTRATION',
              title: 'Active Business Registration & Tax Compliance',
              description: 'Verify statutory GST/PAN registration in business profile.',
              isMandatory: true,
              minTurnoverInr: null,
              minExperience: null,
              sourceDocument: tender.officialSourceUrl || 'Tender Record',
              sourcePage: null,
              sourceSection: 'Baseline Compliance',
            },
          ];

    for (const req of requirements) {
      const sourceRef = [req.sourceDocument, req.sourceSection, req.sourcePage ? `p.${req.sourcePage}` : null]
        .filter(Boolean)
        .join(' | ');

      if (!profile) {
        evaluatedResults.push({
          requirementId: req.id,
          requirementText: `${req.title}: ${req.description}`,
          isMandatory: req.isMandatory,
          sourceReference: sourceRef || 'Not Disclosed',
          profileEvidence: 'No business profile created',
          status: EligibilityMatchStatus.EVIDENCE_MISSING,
          missingInfo: 'Business onboarding profile has not been completed.',
          recommendedAction: 'Complete organization business profile before bidding.',
        });
        continue;
      }

      let status: EligibilityMatchStatus = EligibilityMatchStatus.REQUIRES_VERIFICATION;
      let evidence = 'Requires manual clause verification against vault documents.';
      let missingInfo: string | undefined;
      let action = 'Confirm supporting certificate in Document Vault.';

      if (req.minTurnoverInr !== null && req.minTurnoverInr !== undefined) {
        const required = Number(req.minTurnoverInr);
        if (latestTurnover === null) {
          status = EligibilityMatchStatus.EVIDENCE_MISSING;
          evidence = 'No annual turnover records found';
          missingInfo = 'Audited annual turnover figures for recent financial years';
          action = 'Add Financial Profile turnover records and upload audited balance sheets.';
        } else if (latestTurnover >= required) {
          status = EligibilityMatchStatus.MEETS;
          evidence = `Self-declared/recorded avg turnover INR ${latestTurnover.toLocaleString('en-IN')} >= INR ${required.toLocaleString('en-IN')}`;
          action = 'Attach CA-certified turnover certificate to bid.';
        } else {
          status = EligibilityMatchStatus.DOES_NOT_MEET;
          evidence = `Recorded avg turnover INR ${latestTurnover.toLocaleString('en-IN')} < required INR ${required.toLocaleString('en-IN')}`;
          missingInfo = 'Turnover shortfall relative to tender requirement';
          action = 'Evaluate JV/Consortium partnership or verify if MSME turnover relaxation applies in the NIT.';
        }
      } else if (req.minExperience !== null && req.minExperience !== undefined) {
        const exp = profile.yearsOfExperience ?? null;
        if (exp === null) {
          status = EligibilityMatchStatus.EVIDENCE_MISSING;
          evidence = 'Years of experience not specified';
          missingInfo = 'Company years of experience & completed project certificates';
          action = 'Update years of experience and add completed projects.';
        } else if (exp >= req.minExperience) {
          status = EligibilityMatchStatus.MEETS;
          evidence = `${exp} years experience & ${profile.projects.length} recorded project(s)`;
          action = 'Attach Work Completion Certificates for matching projects.';
        } else {
          status = EligibilityMatchStatus.DOES_NOT_MEET;
          evidence = `${exp} years experience < required ${req.minExperience} years`;
          action = 'Check NIT for startup/MSME prior-experience relaxation clauses.';
        }
      } else if (req.category === 'CERTIFICATION') {
        const reqWords = `${req.title} ${req.description}`.toLowerCase();
        const matchedCert = profile.certifications.find((c) => {
          const certName = c.name.toLowerCase();
          return (
            (reqWords.includes('27001') && certName.includes('27001')) ||
            (reqWords.includes('9001') && certName.includes('9001')) ||
            (reqWords.includes('13485') && certName.includes('13485')) ||
            reqWords.includes(certName.split(' ')[0])
          );
        });
        if (matchedCert) {
          status = EligibilityMatchStatus.MEETS;
          evidence = `Recorded certification: ${matchedCert.name} (${matchedCert.verificationStatus})`;
          action = 'Verify certificate validity on bid closing date.';
        } else {
          status = EligibilityMatchStatus.EVIDENCE_MISSING;
          evidence = 'Matching certification not recorded in business profile';
          missingInfo = `Required certification matching "${req.title}"`;
          action = 'Upload valid certificate if held, or mark requirement gap.';
        }
      } else if (req.category === 'REGISTRATION') {
        const hasGst = profile.registrations.some((r) => r.registrationType === 'GST');
        const reqWords = `${req.title} ${req.description}`.toLowerCase();
        if (reqWords.includes('gst') && hasGst) {
          status = EligibilityMatchStatus.MEETS;
          evidence = 'GST registration recorded in business profile (self-declared)';
          action = 'Ensure GST certificate PDF is attached in Document Vault.';
        } else if (reqWords.includes('electrical') || reqWords.includes('license')) {
          const hasLic = profile.registrations.some((r) => r.registrationType === 'CONTRACTOR_LICENSE');
          status = hasLic ? EligibilityMatchStatus.REQUIRES_VERIFICATION : EligibilityMatchStatus.EVIDENCE_MISSING;
          evidence = hasLic ? 'Contractor license recorded; verify class & state validity' : 'No contractor license recorded';
          action = 'Verify state electrical/contractor license class in official NIT.';
        } else {
          status = profile.registrations.length > 0 ? EligibilityMatchStatus.MEETS : EligibilityMatchStatus.EVIDENCE_MISSING;
          evidence = `${profile.registrations.length} statutory registration(s) on file`;
        }
      }

      evaluatedResults.push({
        requirementId: req.id,
        requirementText: `${req.title}: ${req.description}`,
        isMandatory: req.isMandatory,
        sourceReference: sourceRef || 'Not Disclosed',
        profileEvidence: evidence,
        status,
        missingInfo,
        recommendedAction: action,
      });
    }

    const mandatoryFailures = evaluatedResults.filter(
      (r) => r.isMandatory && r.status === EligibilityMatchStatus.DOES_NOT_MEET,
    ).length;
    const missingEvidenceCount = evaluatedResults.filter(
      (r) => r.status === EligibilityMatchStatus.EVIDENCE_MISSING,
    ).length;
    const meetsCount = evaluatedResults.filter((r) => r.status === EligibilityMatchStatus.MEETS).length;
    const suitabilityScore =
      evaluatedResults.length > 0 ? Math.round((meetsCount / evaluatedResults.length) * 100) : 0;

    let overallStatus = 'ELIGIBLE_PRELIMINARY';
    if (!profile) {
      overallStatus = 'INSUFFICIENT_DATA';
    } else if (mandatoryFailures > 0) {
      overallStatus = 'LIKELY_INELIGIBLE';
    } else if (missingEvidenceCount > 0) {
      overallStatus = 'CONDITIONAL_GAPS';
    }

    const assessment = await this.prisma.eligibilityAssessment.create({
      data: {
        organizationId,
        tenderId,
        overallStatus,
        suitabilityScore,
        mandatoryFailures,
        missingEvidenceCount,
        disclaimer:
          'Preliminary automated assessment based on stored profile data. Does not guarantee official tender eligibility or qualification.',
        results: {
          create: evaluatedResults,
        },
      },
      include: { results: true },
    });

    await this.audit.log({
      organizationId,
      actorId: userId,
      action: 'ELIGIBILITY_ASSESSED',
      resourceType: 'EligibilityAssessment',
      resourceId: assessment.id,
      details: { tenderId, overallStatus, mandatoryFailures },
    });

    return assessment;
  }

  async computeRecommendations(organizationId: string) {
    const profile = await this.prisma.businessProfile.findUnique({
      where: { organizationId },
      include: { financials: { orderBy: { financialYear: 'desc' }, take: 1 } },
    });
    const tenders = await this.prisma.tender.findMany({
      where: { status: { in: ['ACTIVE', 'CORRIGENDUM_ISSUED'] } },
      include: { category: true, requirements: true },
      take: 50,
    });

    const recommendations = [];
    for (const tender of tenders) {
      let score = 20;
      const matchingCapabilities: string[] = [];
      const eligibilityGaps: string[] = [];
      const reasons: string[] = [];

      if (profile) {
        if (tender.category && profile.preferredCategories.includes(tender.category.slug)) {
          score += 35;
          matchingCapabilities.push(`Preferred category: ${tender.category.name}`);
          reasons.push(`Matches preferred category (${tender.category.name})`);
        }
        if (tender.state && profile.preferredStates.includes(tender.state)) {
          score += 20;
          matchingCapabilities.push(`Target state: ${tender.state}`);
          reasons.push(`Located in preferred operating state (${tender.state})`);
        }
        const textBlob = `${tender.title} ${tender.scopeOfWork || ''} ${tender.keywords.join(' ')}`.toLowerCase();
        for (const svc of profile.servicesOffered) {
          if (textBlob.includes(svc.toLowerCase())) {
            score += 10;
            matchingCapabilities.push(`Service match: ${svc}`);
          }
        }
        if (
          tender.estimatedValue &&
          profile.preferredMinValue &&
          profile.preferredMaxValue &&
          Number(tender.estimatedValue) >= Number(profile.preferredMinValue) &&
          Number(tender.estimatedValue) <= Number(profile.preferredMaxValue)
        ) {
          score += 15;
          reasons.push('Contract value aligns with preferred range');
        }
        const avgTurnover = profile.financials[0] ? Number(profile.financials[0].annualTurnoverInr) : 0;
        const maxTurnoverReq = tender.requirements.reduce(
          (m, r) => (r.minTurnoverInr && Number(r.minTurnoverInr) > m ? Number(r.minTurnoverInr) : m),
          0,
        );
        if (maxTurnoverReq > 0 && avgTurnover < maxTurnoverReq) {
          eligibilityGaps.push(
            `Turnover requirement INR ${maxTurnoverReq.toLocaleString('en-IN')} exceeds latest recorded turnover`,
          );
          score = Math.max(10, score - 15);
        }
      } else {
        reasons.push('Complete business profile to personalize relevance scoring');
      }

      const finalScore = Math.min(99, score);
      await this.prisma.tenderRecommendation.upsert({
        where: { organizationId_tenderId: { organizationId, tenderId: tender.id } },
        update: {
          relevanceScore: finalScore,
          matchingCapabilities,
          eligibilityGaps,
          reasons: reasons.length ? reasons : ['Active procurement opportunity'],
          computedAt: new Date(),
        },
        create: {
          organizationId,
          tenderId: tender.id,
          relevanceScore: finalScore,
          matchingCapabilities,
          eligibilityGaps,
          reasons: reasons.length ? reasons : ['Active procurement opportunity'],
        },
      });
      recommendations.push({ tenderId: tender.id, relevanceScore: finalScore });
    }

    return this.prisma.tenderRecommendation.findMany({
      where: { organizationId },
      orderBy: { relevanceScore: 'desc' },
      take: 20,
      include: {
        tender: {
          include: { category: { select: { name: true, slug: true } } },
        },
      },
    });
  }

  async listConversations(organizationId: string, userId: string) {
    return this.prisma.aIConversation.findMany({
      where: { organizationId, userId },
      orderBy: { updatedAt: 'desc' },
      include: {
        tender: { select: { id: true, referenceNumber: true, title: true } },
        messages: { orderBy: { createdAt: 'asc' }, take: 2 },
      },
    });
  }

  async getConversation(organizationId: string, userId: string, conversationId: string) {
    const conv = await this.prisma.aIConversation.findFirst({
      where: { id: conversationId, organizationId, userId },
      include: {
        tender: { select: { id: true, referenceNumber: true, title: true } },
        messages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!conv) throw new NotFoundException('Conversation not found');
    return conv;
  }

  async deleteConversation(organizationId: string, userId: string, conversationId: string) {
    await this.prisma.aIConversation.deleteMany({
      where: { id: conversationId, organizationId, userId },
    });
    return { deleted: true };
  }

  async askAssistant(
    organizationId: string,
    userId: string,
    body: { conversationId?: string; tenderId?: string; question: string },
  ) {
    await this.checkMonthlyQuota(organizationId);

    let conv = body.conversationId
      ? await this.prisma.aIConversation.findFirst({
          where: { id: body.conversationId, organizationId, userId },
        })
      : null;

    if (!conv) {
      conv = await this.prisma.aIConversation.create({
        data: {
          organizationId,
          userId,
          tenderId: body.tenderId,
          title: body.question.slice(0, 80),
        },
      });
    }

    await this.prisma.aIMessage.create({
      data: {
        conversationId: conv.id,
        role: 'user',
        content: body.question,
      },
    });

    const tender = body.tenderId || conv.tenderId
      ? await this.prisma.tender.findUnique({
          where: { id: (body.tenderId || conv.tenderId)! },
          include: { requirements: true, corrigenda: true, documents: true },
        })
      : null;

    const contextChunks = tender
      ? [
          {
            source: `Tender ${tender.referenceNumber}`,
            page: 1,
            section: 'Overview & Financial Terms',
            text: `Title: ${tender.title}. Authority: ${tender.issuingAuthorityName || 'Not Disclosed'}. Estimated Value: ${tender.estimatedValue || 'Not Disclosed'}. EMD: ${tender.emdAmount || 'Not Disclosed'}. Closing Date: ${tender.closingDate?.toISOString() || 'Not Disclosed'}. Scope: ${tender.scopeOfWork || tender.description || 'Not Disclosed'}.`,
          },
          ...tender.requirements.map((r) => ({
            source: r.sourceDocument || `Requirement (${r.category})`,
            page: r.sourcePage || 1,
            section: r.sourceSection || r.category,
            text: `${r.title}: ${r.description} (Mandatory: ${r.isMandatory})`,
          })),
          ...tender.corrigenda.map((c) => ({
            source: `Corrigendum ${c.corrigendumNumber}`,
            page: 1,
            section: c.changeType,
            text: `${c.title}. Previous: ${c.previousRequirement || 'N/A'}. Updated: ${c.updatedRequirement || 'N/A'}.`,
          })),
        ]
      : [];

    const start = Date.now();
    const aiResp = await this.callAiService<{
      answer: string;
      citations: Array<{ source: string; page?: number; section?: string; excerpt: string }>;
      uncertaintyNotice: string;
      provider: string;
      modelVersion: string;
      inputTokens: number;
      outputTokens: number;
    }>('/assistant/query', {
      question: body.question,
      organizationId,
      tenderId: tender?.id,
      contextChunks,
    });

    const assistantMsg = await this.prisma.aIMessage.create({
      data: {
        conversationId: conv.id,
        role: 'assistant',
        content: `${aiResp.answer}\n\n_${aiResp.uncertaintyNotice}_`,
        citations: (aiResp.citations ?? []) as object,
      },
    });

    await this.prisma.aIUsageLog.create({
      data: {
        organizationId,
        userId,
        operation: 'ASSISTANT',
        provider: aiResp.provider || 'extractive',
        modelVersion: aiResp.modelVersion || '1.0',
        inputTokens: aiResp.inputTokens || 0,
        outputTokens: aiResp.outputTokens || 0,
        latencyMs: Date.now() - start,
      },
    });

    return {
      conversationId: conv.id,
      message: assistantMsg,
    };
  }

  async submitMessageFeedback(messageId: string, feedback: 1 | -1) {
    return this.prisma.aIMessage.update({
      where: { id: messageId },
      data: { feedback },
    });
  }
}
