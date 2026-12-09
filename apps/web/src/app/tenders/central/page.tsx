import React, { Suspense } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { TenderExplorer } from '@/components/tender-explorer';

export default function CentralTendersPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-sm">Loading central tenders...</div>}>
          <TenderExplorer presetLevel="CENTRAL" heading="Central Government Tenders" />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
