import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Card } from '@/components/ui';

export default function ResourcesPage() {
  const portals = [
    { name: 'Central Public Procurement Portal (CPPP)', url: 'https://eprocure.gov.in/', desc: 'Official NIC portal for Central Government tenders and corrigenda.' },
    { name: 'Government e-Marketplace (GeM)', url: 'https://gem.gov.in/', desc: 'National public procurement portal for goods and services.' },
    { name: 'Indian Railways E-Procurement (IREPS)', url: 'https://www.ireps.gov.in/', desc: 'Official Indian Railways goods, works, and services tendering portal.' },
    { name: 'Andhra Pradesh eProcurement', url: 'https://tender.apeprocurement.gov.in/', desc: 'Official state procurement portal for Andhra Pradesh departments.' },
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 space-y-6">
        <h1 className="text-3xl font-bold">Official Procurement Resources</h1>
        <p className="text-sm text-slate-600 dark:text-slate-400">
          Direct links to official Indian government procurement portals. Always verify final NIT documents and submit bids directly through authorized portals.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          {portals.map((p) => (
            <Card key={p.url}>
              <h2 className="text-base font-semibold">{p.name}</h2>
              <p className="mt-1 text-xs text-slate-500">{p.desc}</p>
              <a href={p.url} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-medium text-[#2563EB] hover:underline">
                Visit {p.url} →
              </a>
            </Card>
          ))}
        </div>
        <div className="pt-4">
          <Link href="/academy" className="text-sm font-medium text-[#2563EB] hover:underline">
            Explore Tender Learning Academy →
          </Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
