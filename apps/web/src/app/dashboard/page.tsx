'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Briefcase,
  Clock,
  AlertTriangle,
  FileWarning,
  IndianRupee,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { formatIndianCompact, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card, EmptyState, ProvenanceBadge, SkeletonCard } from '@/components/ui';

interface DashboardSummary {
  hasOrganization: boolean;
  metrics: {
    newlyDiscoveredTenders: number;
    savedTenders: number;
    activeBids: number;
    submittedBids: number;
    awardedContracts: number;
    estimatedPipelineValueInr: number;
    upcomingDeadlines7d: number;
    pendingTasks: number;
    expiringDocuments30d: number;
    unreadNotifications: number;
  };
  recentTenders: Array<{
    id: string;
    referenceNumber: string;
    slug: string;
    title: string;
    state?: string;
    estimatedValue?: string | number | null;
    closingDate?: string | null;
    isDemo: boolean;
  }>;
  recentCorrigenda: Array<{
    id: string;
    corrigendumNumber: string;
    title: string;
    tender: { slug: string; referenceNumber: string };
  }>;
  teamActivities: Array<{ id: string; summary: string; createdAt: string }>;
  calculatedFromStoredDataAt: string;
}

export default function DashboardPage() {
  const { user, loading } = useAuth();

  const { data, isLoading, error } = useQuery({
    queryKey: ['dashboard-summary'],
    enabled: Boolean(user),
    queryFn: () => apiFetch<DashboardSummary>('/dashboard/summary'),
  });

  return (
    <AppShell title="Business Dashboard">
      {!loading && !user && (
        <EmptyState
          title="Sign in to view your personalized procurement dashboard"
          description="Track active bids, pipeline value, eligibility recommendations, and compliance deadlines."
          action={
            <Link href="/login">
              <Button>Sign In</Button>
            </Link>
          }
        />
      )}

      {user && isLoading && (
        <div className="grid gap-4 md:grid-cols-4">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
      )}

      {error && (
        <Card className="border-red-300 text-sm text-red-600">
          Failed to load dashboard metrics: {(error as Error).message}
        </Card>
      )}

      {data && (
        <div className="space-y-6">
          {/* Metric Cards (Calculated Strictly from Stored DB Data) */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <Card>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Active Bids</span>
                <Briefcase className="h-4 w-4 text-[#2563EB]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{data.metrics.activeBids}</div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.submittedBids} submitted</div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Pipeline Value</span>
                <IndianRupee className="h-4 w-4 text-[#16A34A]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">
                {formatIndianCompact(data.metrics.estimatedPipelineValueInr)}
              </div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.awardedContracts} contracts awarded</div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Deadlines (7d)</span>
                <Clock className="h-4 w-4 text-[#F59E0B]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{data.metrics.upcomingDeadlines7d}</div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.pendingTasks} pending tasks</div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Saved Tenders</span>
                <Sparkles className="h-4 w-4 text-[#14B8A6]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{data.metrics.savedTenders}</div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.newlyDiscoveredTenders} new (7d)</div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>Expiring Docs (30d)</span>
                <FileWarning className="h-4 w-4 text-[#DC2626]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{data.metrics.expiringDocuments30d}</div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.unreadNotifications} unread alerts</div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Active / Closing Soon Tenders */}
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Closing Soon & Newly Indexed Tenders</h2>
                <Link href="/tenders" className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline">
                  All Tenders <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {data.recentTenders.map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                    <div>
                      <div className="flex items-center gap-2">
                        {t.isDemo && <ProvenanceBadge kind="DEMO" />}
                        <span className="font-mono text-slate-500">{t.referenceNumber}</span>
                      </div>
                      <Link href={`/tenders/${t.slug}`} className="mt-1 block text-sm font-medium hover:text-[#2563EB]">
                        {t.title}
                      </Link>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-semibold">{formatIndianCompact(t.estimatedValue)}</div>
                      <div className="text-slate-500">{formatISTDateTime(t.closingDate)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            {/* Corrigenda & Team Activity */}
            <div className="space-y-4">
              <Card>
                <h2 className="flex items-center gap-2 text-base font-semibold">
                  <AlertTriangle className="h-4 w-4 text-[#F59E0B]" /> Corrigendum Alerts
                </h2>
                {data.recentCorrigenda.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No recent corrigenda recorded.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.recentCorrigenda.map((c) => (
                      <li key={c.id} className="rounded bg-amber-50 p-2 dark:bg-amber-950/30">
                        <Link href={`/tenders/${c.tender.slug}`} className="font-medium hover:underline">
                          {c.corrigendumNumber}: {c.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <h2 className="text-base font-semibold">Team Activity</h2>
                {data.teamActivities.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No organization activity yet. Create a bid workspace to begin.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.teamActivities.map((a) => (
                      <li key={a.id} className="border-l-2 border-[#2563EB] pl-2.5">
                        <div>{a.summary}</div>
                        <div className="text-[11px] text-slate-400">{formatISTDateTime(a.createdAt)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            All metrics calculated from actual stored database records as of {formatISTDateTime(data.calculatedFromStoredDataAt)}.
          </p>
        </div>
      )}
    </AppShell>
  );
}
