'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { formatINR } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card } from '@/components/ui';

export default function PricingPage() {
  const { data: plans } = useQuery({
    queryKey: ['public-plans'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          tier: string;
          name: string;
          monthlyPriceInr: string | number;
          annualPriceInr?: string | number | null;
          description: string;
          isCustom: boolean;
          features: Record<string, string>;
        }>
      >('/billing/plans', { skipAuth: true }),
  });

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-12 sm:px-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Configurable Subscription Plans</h1>
          <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
            Suggested introductory pricing in INR. Plans and AI usage limits are dynamically configurable by platform administrators.
          </p>
        </div>

        <div className="mt-10 grid gap-5 md:grid-cols-5">
          {(plans ?? []).map((p) => (
            <Card key={p.id} className="flex flex-col justify-between">
              <div>
                <div className="text-sm font-semibold text-[#2563EB]">{p.name}</div>
                <div className="mt-2 text-2xl font-bold tabular-nums">
                  {p.isCustom
                    ? 'Custom'
                    : Number(p.monthlyPriceInr) === 0
                      ? 'Free'
                      : `${formatINR(p.monthlyPriceInr)}/mo`}
                </div>
                <p className="mt-2 text-xs text-slate-500">{p.description}</p>
                <ul className="mt-4 space-y-2 text-xs">
                  {Object.values(p.features || {}).map((f) => (
                    <li key={f} className="flex items-start gap-1.5">
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <Link href={p.isCustom ? '/enterprise' : '/register'} className="mt-6 block">
                <Button className="w-full" size="sm" variant={p.tier === 'PROFESSIONAL' ? 'primary' : 'outline'}>
                  {p.isCustom ? 'Contact Sales' : `Start ${p.name}`}
                </Button>
              </Link>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
