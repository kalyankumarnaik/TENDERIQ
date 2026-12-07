'use client';

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { formatINR, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Card, ProvenanceBadge } from '@/components/ui';

export default function TenderResultsPage() {
  const { data } = useQuery({
    queryKey: ['tender-awards'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          tenderTitle: string;
          awardingAuthority: string;
          categoryName?: string;
          workLocation?: string;
          publishedValueInr?: string | number | null;
          awardDate: string;
          awardedOrganization: string;
          isDemo: boolean;
        }>
      >('/tenders/awards', { skipAuth: true }),
  });

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold">Published Tender Award Results</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Displays publicly available contract award records and clearly labeled demonstration samples.
        </p>
        <div className="mt-6 space-y-3">
          {(data ?? []).map((a) => (
            <Card key={a.id} className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  {a.isDemo && <ProvenanceBadge kind="DEMO" />}
                  <span className="text-xs text-slate-500">{a.categoryName} · {a.workLocation}</span>
                </div>
                <h2 className="mt-1 text-base font-semibold">{a.tenderTitle}</h2>
                <p className="text-xs text-slate-500">
                  Authority: {a.awardingAuthority} · Awarded to: <strong>{a.awardedOrganization}</strong>
                </p>
              </div>
              <div className="text-right tabular-nums">
                <div className="text-base font-bold text-[#16A34A]">{formatINR(a.publishedValueInr)}</div>
                <div className="text-xs text-slate-500">{formatISTDateTime(a.awardDate)}</div>
              </div>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
