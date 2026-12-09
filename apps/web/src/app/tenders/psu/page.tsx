import React, { Suspense } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { TenderExplorer } from '@/components/tender-explorer';

export default function PsuTendersPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-sm">Loading PSU tenders...</div>}>
          <TenderExplorer presetLevel="PSU" heading="Public Sector Undertaking (PSU) Tenders" />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
