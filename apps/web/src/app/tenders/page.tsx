import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { TenderExplorer } from '@/components/tender-explorer';

export const metadata: Metadata = {
  title: 'Search Government & PSU Tenders',
  description:
    'Search active Indian Central, State, and PSU procurement tenders with official source provenance, EMD filters, and CSV export.',
};

export default function TendersPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-sm text-slate-500">Loading tender explorer...</div>}>
          <TenderExplorer />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
