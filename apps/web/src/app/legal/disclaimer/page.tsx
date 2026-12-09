import React from 'react';
import { TENDERIQ_BRAND } from '@tenderiq/config';
import { PublicNavbar, PublicFooter } from '@/components/shell';

export default function DisclaimerPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 space-y-4 text-sm text-slate-700 dark:text-slate-300">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Official Disclaimer</h1>
        <p>{TENDERIQ_BRAND.disclaimer}</p>
        <p>AI-generated tender summaries, eligibility assessments, and proposal drafts do not constitute legal advice and do not guarantee tender eligibility, bid acceptance, or contract awards.</p>
      </main>
      <PublicFooter />
    </div>
  );
}
