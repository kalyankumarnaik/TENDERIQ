import React, { Suspense } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { TenderExplorer } from '@/components/tender-explorer';

export default function LatestTendersPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-sm">Loading latest tenders...</div>}>
          <TenderExplorer heading="Latest Published Tenders" />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
