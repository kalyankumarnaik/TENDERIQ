'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { INDIAN_STATES } from '@tenderiq/config';
import { apiFetch } from '@/lib/api';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Badge, Card } from '@/components/ui';

export default function StatesPage() {
  const { data } = useQuery({
    queryKey: ['tender-facets'],
    queryFn: () =>
      apiFetch<{ states: Array<{ state: string; count: number }> }>('/tenders/facets', { skipAuth: true }),
  });
  const counts = new Map((data?.states ?? []).map((s) => [s.state, s.count]));

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold">State-Wise Tenders</h1>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-4">
          {INDIAN_STATES.map((s) => (
            <Link key={s} href={`/tenders?state=${encodeURIComponent(s)}`}>
              <Card className="flex items-center justify-between hover:border-[#2563EB]">
                <span className="text-sm font-medium">{s}</span>
                <Badge tone="neutral">{counts.get(s) ?? 0}</Badge>
              </Card>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
