import React from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';

export default function TermsPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 space-y-4 text-sm text-slate-700 dark:text-slate-300">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Terms and Conditions</h1>
        <p>TenderIQ is an independent business assistance tool. Official procurement portal terms and tender notices always prevail over platform summaries or AI extractions.</p>
        <p>Users are prohibited from using the platform to facilitate collusive bidding, bid rigging, unauthorized scraping of restricted government portals, or submitting fabricated credentials.</p>
      </main>
      <PublicFooter />
    </div>
  );
}
