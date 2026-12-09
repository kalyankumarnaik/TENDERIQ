'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  Briefcase,
  Clock,
  AlertTriangle,
  IndianRupee,
  Sparkles,
  ArrowRight,
  Search,
  Upload,
  Calculator,
} from 'lucide-react';
import { formatIndianCompact, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { AppShell } from '@/components/shell';
import { Button, Card, EmptyState, ProvenanceBadge, SkeletonCard } from '@/components/ui';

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
    <AppShell title="Dashboard">
      {!loading && !user && (
        <EmptyState
          title="Sign in to open your procurement workspace"
          description="Track active bids, pipeline value, eligibility checks, and deadlines in one place."
          action={
            <Link href="/login">
              <Button>Sign In</Button>
            </Link>
          }
        />
      )}

      {user && isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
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
          {/* Quick Actions Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Welcome back{user?.profile?.fullName ? `, ${user.profile.fullName}` : ''}
              </h2>
              <p className="text-xs text-slate-500">
                Real-time metrics computed from your stored workspace data.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/tenders"><Button size="sm" variant="outline"><Search className="h-3.5 w-3.5" /> Discover</Button></Link>
              <Link href="/ingestion"><Button size="sm" variant="outline"><Upload className="h-3.5 w-3.5" /> Import NIT</Button></Link>
              <Link href="/calculator"><Button size="sm"><Calculator className="h-3.5 w-3.5" /> Calculator</Button></Link>
            </div>
          </div>

          {/* Clean 4-Card KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Active Bids</span>
                <Briefcase className="h-4 w-4 text-[#2563EB]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{data.metrics.activeBids}</div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.submittedBids} submitted · {data.metrics.awardedContracts} awarded</div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Pipeline Value</span>
                <IndianRupee className="h-4 w-4 text-[#16A34A]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">
                {formatIndianCompact(data.metrics.estimatedPipelineValueInr)}
              </div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.savedTenders} saved · {data.metrics.newlyDiscoveredTenders} new (7d)</div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Deadlines (7d)</span>
                <Clock className="h-4 w-4 text-[#F59E0B]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{data.metrics.upcomingDeadlines7d}</div>
              <div className="mt-1 text-xs text-slate-500">{data.metrics.pendingTasks} open tasks</div>
            </Card>
            <Card>
              <div className="flex items-center justify-between text-xs font-medium text-slate-500">
                <span>Compliance & Alerts</span>
                <Sparkles className="h-4 w-4 text-[#14B8A6]" />
              </div>
              <div className="mt-2 text-2xl font-bold tabular-nums">{data.metrics.expiringDocuments30d}</div>
              <div className="mt-1 text-xs text-slate-500">docs expiring (30d) · {data.metrics.unreadNotifications} alerts</div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-semibold">Closing Soon & Recent Tenders</h3>
                <Link href="/tenders" className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] hover:underline">
                  View All <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
              <div className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
                {data.recentTenders.map((t) => (
                  <div key={t.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {t.isDemo && <ProvenanceBadge kind="DEMO" />}
                        <span className="font-mono text-slate-400">{t.referenceNumber}</span>
                      </div>
                      <Link href={`/tenders/${t.slug}`} className="mt-1 block truncate text-sm font-medium hover:text-[#2563EB]">
                        {t.title}
                      </Link>
                    </div>
                    <div className="text-right tabular-nums">
                      <div className="font-semibold">{formatIndianCompact(t.estimatedValue)}</div>
                      <div className="text-slate-400">{formatISTDateTime(t.closingDate)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>

            <div className="space-y-4">
              <Card>
                <h3 className="flex items-center gap-2 text-sm font-semibold">
                  <AlertTriangle className="h-4 w-4 text-[#F59E0B]" /> Corrigendum Alerts
                </h3>
                {data.recentCorrigenda.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No recent corrigenda.</p>
                ) : (
                  <ul className="mt-3 space-y-2 text-xs">
                    {data.recentCorrigenda.map((c) => (
                      <li key={c.id} className="rounded-lg bg-amber-50 p-2.5 dark:bg-amber-950/30">
                        <Link href={`/tenders/${c.tender.slug}`} className="font-medium hover:underline">
                          {c.corrigendumNumber}: {c.title}
                        </Link>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>

              <Card>
                <h3 className="text-sm font-semibold">Recent Activity</h3>
                {data.teamActivities.length === 0 ? (
                  <p className="mt-3 text-xs text-slate-500">No workspace activity yet.</p>
                ) : (
                  <ul className="mt-3 space-y-2.5 text-xs">
                    {data.teamActivities.map((a) => (
                      <li key={a.id} className="border-l-2 border-[#2563EB] pl-3">
                        <div className="text-slate-700 dark:text-slate-200">{a.summary}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{formatISTDateTime(a.createdAt)}</div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
