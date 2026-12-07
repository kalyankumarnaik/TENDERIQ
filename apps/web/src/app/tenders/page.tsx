import React, { Suspense } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { TenderExplorer } from '@/components/tender-explorer';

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
