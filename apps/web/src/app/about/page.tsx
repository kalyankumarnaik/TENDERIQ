import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card } from '@/components/ui';

export default function AboutPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 space-y-6">
        <h1 className="text-3xl font-bold">About TenderIQ</h1>
        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          TenderIQ is an independent business assistance and procurement intelligence platform built to help Indian MSMEs, startups, contractors, and enterprise bid teams navigate public procurement with clarity, compliance discipline, and financial accuracy.
        </p>
        <Card>
          <h2 className="text-lg font-semibold">Our Commitment to Procurement Integrity</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-600 dark:text-slate-300">
            <li>We clearly separate official tender source information from AI-generated analysis and user-entered estimates.</li>
            <li>We never imply government affiliation, bypass portal security controls, or fabricate company qualifications.</li>
            <li>We require explicit human verification and authorization before final proposals or bids are marked ready.</li>
          </ul>
        </Card>
        <Link href="/tenders"><Button>Explore Tenders</Button></Link>
      </main>
      <PublicFooter />
    </div>
  );
}
