import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Card } from '@/components/ui';

export default function HelpPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 space-y-5">
        <h1 className="text-3xl font-bold">Help Center</h1>
        <Card>
          <h2 className="font-semibold">Getting Started</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            1. Register your organization · 2. Complete Business Onboarding · 3. Search tenders or upload NIT PDFs in Import/Upload · 4. Run Eligibility & Bid Calculator.
          </p>
        </Card>
        <Card>
          <h2 className="font-semibold">Need Technical Support?</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Sign in to submit a support ticket or visit our <Link href="/contact" className="text-[#2563EB] underline">Contact page</Link>.
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
