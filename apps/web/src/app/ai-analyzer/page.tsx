'use client';

import React from 'react';
import Link from 'next/link';
import { Sparkles, ShieldCheck, FileSearch } from 'lucide-react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card, ProvenanceBadge } from '@/components/ui';

export default function AiAnalyzerPublicPage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6">
        <ProvenanceBadge kind="AI" />
        <h1 className="mt-3 text-3xl font-bold">AI Tender Document Analyzer</h1>
        <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
          Upload NITs, RFPs, BOQs, and scanned tender PDFs to extract structured eligibility requirements, financial terms, dates, and missing clauses with page & section citations.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Card>
            <FileSearch className="h-5 w-5 text-[#2563EB]" />
            <h2 className="mt-3 text-base font-semibold">Multi-Format Parsing</h2>
            <p className="mt-1 text-xs text-slate-500">Supports PDF, DOCX, XLSX, TXT, and OCR fallback with untrusted-document prompt isolation.</p>
          </Card>
          <Card>
            <Sparkles className="h-5 w-5 text-[#14B8A6]" />
            <h2 className="mt-3 text-base font-semibold">Page-Cited Extractions</h2>
            <p className="mt-1 text-xs text-slate-500">Every extracted requirement links back to its source section and page number—never invented.</p>
          </Card>
          <Card>
            <ShieldCheck className="h-5 w-5 text-[#16A34A]" />
            <h2 className="mt-3 text-base font-semibold">Explainable Eligibility</h2>
            <p className="mt-1 text-xs text-slate-500">Cross-checks turnover, certifications, and registrations against your business profile transparently.</p>
          </Card>
        </div>

        <div className="mt-8 flex gap-3">
          <Link href="/assistant"><Button>Open AI Assistant</Button></Link>
          <Link href="/tenders"><Button variant="outline">Browse Indexed Tenders</Button></Link>
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
