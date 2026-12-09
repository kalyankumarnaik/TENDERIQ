import React from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';

export default function PrivacyPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6 space-y-4 text-sm text-slate-700 dark:text-slate-300">
        <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">Privacy Policy</h1>
        <p>TenderIQ processes business registration, tender document, and bid workspace data strictly for authorized organization users in alignment with Indian data protection principles.</p>
        <p>Private document vault files, BOQs, and financial projections are tenant-isolated and never shared across organizations or exposed to search engines.</p>
        <p>Users may export their account data or request account deletion at any time from Account Settings.</p>
      </main>
      <PublicFooter />
    </div>
  );
}
