'use client';

import React from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Badge, Card } from '@/components/ui';

export default function DepartmentsPage() {
  const { data } = useQuery({
    queryKey: ['tender-facets'],
    queryFn: () =>
      apiFetch<{ departments: Array<{ departmentName: string; count: number }> }>('/tenders/facets', { skipAuth: true }),
  });

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold">Department-Wise Tenders</h1>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 md:grid-cols-3">
          {(data?.departments ?? []).map((d) => (
            <Link key={d.departmentName} href={`/tenders?q=${encodeURIComponent(d.departmentName)}`}>
              <Card className="flex items-center justify-between hover:border-[#2563EB]">
                <span className="text-sm font-medium">{d.departmentName}</span>
                <Badge tone="blue">{d.count}</Badge>
              </Card>
            </Link>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
