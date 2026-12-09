'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { TENDER_CATEGORIES } from '@tenderiq/config';
import { apiFetch } from '@/lib/api';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Badge, Card } from '@/components/ui';

export default function CategoriesPage() {
  const { data } = useQuery({
    queryKey: ['tender-categories'],
    queryFn: () =>
      apiFetch<Array<{ id: string; name: string; slug: string; _count: { tenders: number } }>>(
        '/tenders/categories',
        { skipAuth: true },
      ),
  });

  const list = data ?? TENDER_CATEGORIES.map((c, i) => ({ id: String(i), name: c.name, slug: c.slug, _count: { tenders: 0 } }));

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold">Tender Categories</h1>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
          Browse procurement opportunities across 27 core infrastructure, IT, healthcare, energy, and service sectors.
        </p>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {list.map((c) => (
            <Link key={c.slug} href={`/tenders?category=${c.slug}`}>
              <Card className="flex items-center justify-between transition-colors hover:border-[#2563EB]">
                <span className="text-sm font-semibold">{c.name}</span>
                <Badge tone="blue">{c._count?.tenders ?? 0}</Badge>
              </Card>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
