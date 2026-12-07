'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bookmark,
  Briefcase,
  Sparkles,
  ShieldCheck,
  ExternalLink,
  AlertTriangle,
  FileText,
  Calendar,
} from 'lucide-react';
import { formatINR, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Badge, Button, Card, ProvenanceBadge, SkeletonCard } from '@/components/ui';
import { toast } from 'sonner';

interface TenderDetail {
  id: string;
  referenceNumber: string;
  slug: string;
  title: string;
  description?: string | null;
  scopeOfWork?: string | null;
  issuingAuthorityName?: string | null;
  departmentName?: string | null;
  tenderType?: string | null;
  procurementMethod?: string | null;
  estimatedValue?: string | number | null;
  emdAmount?: string | number | null;
  tenderFee?: string | number | null;
  performanceSecurityPct?: string | number | null;
  publicationDate?: string | null;
  documentDownloadDeadline?: string | null;
  preBidMeetingDate?: string | null;
  closingDate?: string | null;
  openingDate?: string | null;
  contractDurationDays?: number | null;
  workLocation?: string | null;
  contactInfo?: string | null;
  officialSourceUrl?: string | null;
  lastSyncedAt: string;
  isDemo: boolean;
  aiSummary?: {
    tenderOverview?: string;
    scopeOfWork?: string;
    financialRequirements?: string;
    eligibilityHighlights?: string[];
    missingInformation?: string[];
    disclaimer?: string;
  } | null;
  category?: { name: string } | null;
  source: { name: string; baseUrl: string };
  requirements: Array<{
    id: string;
    category: string;
    title: string;
    description: string;
    isMandatory: boolean;
    sourceDocument?: string | null;
    sourcePage?: number | null;
    sourceSection?: string | null;
    isAiExtracted: boolean;
  }>;
  documents: Array<{
    id: string;
    title: string;
    documentType: string;
    fileName: string;
    extractionStatus: string;
  }>;
  corrigenda: Array<{
    id: string;
    corrigendumNumber: string;
    title: string;
    changeType: string;
    previousRequirement?: string | null;
    updatedRequirement?: string | null;
    impactSummary?: string | null;
    publishedAt: string;
  }>;
}

export default function TenderDetailPage() {
  const params = useParams<{ idOrSlug: string }>();
  const router = useRouter();
  const qc = useQueryClient();
  const { user, activeOrgId } = useAuth();
  const [eligibility, setEligibility] = useState<{
    overallStatus: string;
    suitabilityScore: number;
    mandatoryFailures: number;
    missingEvidenceCount: number;
    disclaimer: string;
    results: Array<{
      id: string;
      requirementText: string;
      isMandatory: boolean;
      sourceReference?: string;
      profileEvidence?: string;
      status: string;
      missingInfo?: string;
      recommendedAction?: string;
    }>;
  } | null>(null);

  const { data: tender, isLoading, error } = useQuery({
    queryKey: ['tender-detail', params.idOrSlug],
    queryFn: () => apiFetch<TenderDetail>(`/tenders/${params.idOrSlug}`, { skipAuth: true }),
  });

  const saveMut = useMutation({
    mutationFn: () => apiFetch(`/tenders/${tender!.id}/save`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => toast.success('Saved tender'),
    onError: (e: Error) => toast.error(e.message),
  });

  const analyzeMut = useMutation({
    mutationFn: () => apiFetch(`/ai/tenders/${tender!.id}/analyze`, { method: 'POST' }),
    onSuccess: () => {
      toast.success('AI analysis completed');
      qc.invalidateQueries({ queryKey: ['tender-detail', params.idOrSlug] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const eligibilityMut = useMutation({
    mutationFn: () =>
      apiFetch<typeof eligibility>('/ai/eligibility/check', {
        method: 'POST',
        body: JSON.stringify({ tenderId: tender!.id }),
      }),
    onSuccess: (res) => {
      setEligibility(res);
      toast.success('Eligibility assessment generated');
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const workspaceMut = useMutation({
    mutationFn: () =>
      apiFetch<{ id: string }>('/bids', {
        method: 'POST',
        body: JSON.stringify({ tenderId: tender!.id }),
      }),
    onSuccess: (ws) => {
      toast.success('Bid workspace ready');
      router.push(`/workspace?id=${ws.id}`);
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {isLoading && <SkeletonCard />}
        {error && <Card className="text-sm text-red-600">Failed to load tender: {(error as Error).message}</Card>}

        {tender && (
          <div className="space-y-6">
            {/* Header & Provenance */}
            <Card>
              <div className="flex flex-wrap items-center gap-2">
                <ProvenanceBadge kind="OFFICIAL" />
                {tender.isDemo && <ProvenanceBadge kind="DEMO" />}
                {tender.category && <Badge tone="blue">{tender.category.name}</Badge>}
                {tender.corrigenda.length > 0 && <Badge tone="amber">{tender.corrigenda.length} Corrigenda</Badge>}
              </div>

              <h1 className="mt-3 text-2xl font-bold text-[#0F172A] dark:text-white">{tender.title}</h1>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
                Reference: <span className="font-semibold">{tender.referenceNumber}</span> · Authority:{' '}
                {tender.issuingAuthorityName || 'Not Disclosed'} · Department: {tender.departmentName || 'Not Disclosed'}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Data Source: {tender.source.name} · Last Synchronized: {formatISTDateTime(tender.lastSyncedAt)}
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {user ? (
                  <>
                    <Button size="sm" variant="outline" onClick={() => saveMut.mutate()}>
                      <Bookmark className="h-4 w-4" /> Save Tender
                    </Button>
                    {activeOrgId && (
                      <>
                        <Button size="sm" variant="secondary" onClick={() => analyzeMut.mutate()} disabled={analyzeMut.isPending}>
                          <Sparkles className="h-4 w-4" /> {analyzeMut.isPending ? 'Analyzing...' : 'Analyze with AI'}
                        </Button>
                        <Button size="sm" variant="outline" onClick={() => eligibilityMut.mutate()} disabled={eligibilityMut.isPending}>
                          <ShieldCheck className="h-4 w-4" /> Check Eligibility
                        </Button>
                        <Button size="sm" onClick={() => workspaceMut.mutate()}>
                          <Briefcase className="h-4 w-4" /> Add to Bid Workspace
                        </Button>
                      </>
                    )}
                  </>
                ) : (
                  <Link href="/login">
                    <Button size="sm">Sign In for AI Analysis & Bid Workspace</Button>
                  </Link>
                )}
                {tender.officialSourceUrl && (
                  <a href={tender.officialSourceUrl} target="_blank" rel="noreferrer">
                    <Button size="sm" variant="ghost">
                      Open Official Portal <ExternalLink className="h-4 w-4" />
                    </Button>
                  </a>
                )}
              </div>
            </Card>

            {/* Key Financials & Dates */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <h2 className="text-base font-semibold">Financial & Contract Terms</h2>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Estimated Contract Value</dt>
                    <dd className="font-semibold tabular-nums">{formatINR(tender.estimatedValue)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Earnest Money Deposit (EMD)</dt>
                    <dd className="font-semibold tabular-nums">{formatINR(tender.emdAmount)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Tender Fee</dt>
                    <dd className="font-semibold tabular-nums">{formatINR(tender.tenderFee)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Performance Security</dt>
                    <dd className="font-semibold tabular-nums">
                      {tender.performanceSecurityPct ? `${tender.performanceSecurityPct}%` : 'Not Disclosed'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Tender Type / Method</dt>
                    <dd className="font-medium">
                      {tender.tenderType || 'Not Disclosed'} / {tender.procurementMethod || 'Not Disclosed'}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Contract Duration</dt>
                    <dd className="font-medium">
                      {tender.contractDurationDays ? `${tender.contractDurationDays} days` : 'Not Disclosed'}
                    </dd>
                  </div>
                </dl>
              </Card>

              <Card>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <Calendar className="h-4 w-4 text-[#2563EB]" /> Critical Dates & Location
                </h2>
                <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="text-xs text-slate-500">Publication Date</dt>
                    <dd className="font-medium tabular-nums">{formatISTDateTime(tender.publicationDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Pre-Bid Meeting</dt>
                    <dd className="font-medium tabular-nums">{formatISTDateTime(tender.preBidMeetingDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Bid Submission Deadline</dt>
                    <dd className="font-semibold text-[#DC2626] tabular-nums">{formatISTDateTime(tender.closingDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-slate-500">Bid Opening Date</dt>
                    <dd className="font-medium tabular-nums">{formatISTDateTime(tender.openingDate)}</dd>
                  </div>
                  <div className="col-span-2">
                    <dt className="text-xs text-slate-500">Work Location</dt>
                    <dd className="font-medium">{tender.workLocation || 'Not Disclosed'}</dd>
                  </div>
                </dl>
              </Card>
            </div>

            {/* AI Summary (if generated) */}
            {tender.aiSummary && (
              <Card className="border-teal-300 dark:border-teal-800">
                <div className="flex items-center justify-between">
                  <ProvenanceBadge kind="AI" />
                  <span className="text-xs text-slate-500">{tender.aiSummary.disclaimer}</span>
                </div>
                <div className="mt-4 space-y-2 text-sm">
                  <p><strong>Scope Summary:</strong> {tender.aiSummary.scopeOfWork}</p>
                  <p><strong>Financial Terms Detected:</strong> {tender.aiSummary.financialRequirements}</p>
                  {tender.aiSummary.missingInformation && tender.aiSummary.missingInformation.length > 0 && (
                    <div className="rounded-lg bg-amber-50 p-3 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
                      <strong>Missing / Unverified Clauses:</strong> {tender.aiSummary.missingInformation.join('; ')}
                    </div>
                  )}
                </div>
              </Card>
            )}

            {/* Explainable Eligibility Result */}
            {eligibility && (
              <Card className="border-[#2563EB]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-base font-semibold">Preliminary Eligibility Assessment</h2>
                    <p className="text-xs text-slate-500">{eligibility.disclaimer}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={eligibility.mandatoryFailures > 0 ? 'red' : eligibility.missingEvidenceCount > 0 ? 'amber' : 'green'}>
                      {eligibility.overallStatus}
                    </Badge>
                    <Badge tone="blue">Suitability: {eligibility.suitabilityScore}%</Badge>
                  </div>
                </div>
                <div className="mt-4 space-y-3">
                  {eligibility.results.map((r, i) => (
                    <div key={r.id || i} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white">{r.requirementText}</span>
                        <Badge tone={r.status === 'MEETS' ? 'green' : r.status === 'DOES_NOT_MEET' ? 'red' : 'amber'}>
                          {r.status}
                        </Badge>
                      </div>
                      <div className="mt-1 text-slate-600 dark:text-slate-400">
                        Source: {r.sourceReference || 'Not Disclosed'} · Evidence: {r.profileEvidence}
                      </div>
                      {r.recommendedAction && (
                        <div className="mt-1 font-medium text-[#2563EB]">Next step: {r.recommendedAction}</div>
                      )}
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Scope & Requirements */}
            <Card>
              <h2 className="text-base font-semibold">Scope of Work & Extracted Eligibility Requirements</h2>
              <p className="mt-2 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">
                {tender.scopeOfWork || tender.description || 'Not Disclosed'}
              </p>

              {tender.requirements.length > 0 && (
                <div className="mt-5 space-y-2">
                  <h3 className="text-sm font-semibold">Requirements & Source Citations</h3>
                  {tender.requirements.map((req) => (
                    <div key={req.id} className="flex flex-wrap items-start justify-between gap-2 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">
                          [{req.category}] {req.title} {req.isMandatory && <span className="text-red-600">*Mandatory</span>}
                        </div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-400">{req.description}</div>
                      </div>
                      <div className="text-right text-[11px] text-slate-500">
                        {req.sourceDocument || 'Tender Record'} {req.sourceSection ? `· ${req.sourceSection}` : ''}{' '}
                        {req.sourcePage ? `· p.${req.sourcePage}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            {/* Corrigenda & Documents */}
            <div className="grid gap-4 md:grid-cols-2">
              <Card>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <AlertTriangle className="h-4 w-4 text-[#F59E0B]" /> Corrigenda History
                </h2>
                {tender.corrigenda.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No corrigenda recorded.</p>
                ) : (
                  <div className="mt-3 space-y-3">
                    {tender.corrigenda.map((c) => (
                      <div key={c.id} className="rounded-lg border border-amber-200 bg-amber-50/50 p-3 text-xs dark:border-amber-900 dark:bg-amber-950/20">
                        <div className="font-semibold">{c.corrigendumNumber}: {c.title}</div>
                        <div className="mt-1">Previous: {c.previousRequirement || 'Not Disclosed'}</div>
                        <div>Updated: {c.updatedRequirement || 'Not Disclosed'}</div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>

              <Card>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <FileText className="h-4 w-4 text-[#2563EB]" /> Tender Documents
                </h2>
                {tender.documents.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">
                    No uploaded documents attached yet. Use Import / Upload NIT in your workspace to extract clauses.
                  </p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {tender.documents.map((d) => (
                      <li key={d.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-2.5 dark:border-slate-800">
                        <span>{d.title} ({d.documentType})</span>
                        <Badge tone={d.extractionStatus === 'COMPLETED' ? 'green' : 'neutral'}>{d.extractionStatus}</Badge>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        )}
      </main>
      <PublicFooter />
    </div>
  );
}
