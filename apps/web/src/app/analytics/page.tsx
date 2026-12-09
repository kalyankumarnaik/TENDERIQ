'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { formatIndianCompact } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Card, ProvenanceBadge } from '@/components/ui';

const COLORS = ['#2563EB', '#14B8A6', '#0F172A', '#F59E0B', '#16A34A', '#6366F1'];

export default function AnalyticsPage() {
  const { data } = useQuery({
    queryKey: ['bi-analytics'],
    queryFn: () =>
      apiFetch<{
        generatedAt: string;
        sourceNote: string;
        stateDistribution: Array<{ state: string; count: number; totalEstimatedValue: number }>;
        categoryDistribution: Array<{ category: string; count: number }>;
        bidPipelineByStage: Array<{ stage: string; count: number; valueInr: number }>;
        conversionStats: { totalWorkspaces: number; awardedCount: number; awardRatePct: number };
        documentReadiness: { totalVaultDocs: number; expiringWithin30Days: number };
        historicalAwards: Array<{
          id: string;
          tenderTitle: string;
          awardingAuthority: string;
          publishedValueInr?: string | number | null;
          awardedOrganization: string;
          isDemo: boolean;
        }>;
      }>('/analytics/overview'),
  });

  return (
    <AppShell title="Business Intelligence & Award Analytics">
      {data && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-4">
            <Card>
              <div className="text-xs text-slate-500">Tracked Bid Workspaces</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{data.conversionStats.totalWorkspaces}</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Awarded Bids</div>
              <div className="mt-1 text-2xl font-bold text-[#16A34A] tabular-nums">{data.conversionStats.awardedCount}</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Vault Documents</div>
              <div className="mt-1 text-2xl font-bold tabular-nums">{data.documentReadiness.totalVaultDocs}</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Expiring Within 30d</div>
              <div className="mt-1 text-2xl font-bold text-[#F59E0B] tabular-nums">{data.documentReadiness.expiringWithin30Days}</div>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="text-base font-semibold">State-Wise Tender Distribution</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.stateDistribution}>
                    <XAxis dataKey="state" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#2563EB" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card>
              <h2 className="text-base font-semibold">Category Share</h2>
              <div className="mt-4 h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.categoryDistribution}
                      dataKey="count"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={85}
                      label
                    >
                      {data.categoryDistribution.map((_, idx) => (
                        <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="text-base font-semibold">Published & Historical Award Intelligence</h2>
            <div className="mt-3 space-y-2 text-xs">
              {data.historicalAwards.map((a) => (
                <div key={a.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div>
                    <div className="flex items-center gap-2">
                      {a.isDemo && <ProvenanceBadge kind="DEMO" />}
                      <span className="font-semibold text-sm">{a.tenderTitle}</span>
                    </div>
                    <div className="text-slate-500">
                      Authority: {a.awardingAuthority} · Awarded To: {a.awardedOrganization}
                    </div>
                  </div>
                  <div className="font-semibold tabular-nums">{formatIndianCompact(a.publishedValueInr)}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-slate-400">{data.sourceNote}</p>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
