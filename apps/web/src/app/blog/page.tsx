import React from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Card } from '@/components/ui';

export default function BlogPage() {
  const articles = [
    {
      title: 'How to Read an NIT Without Missing Disqualification Clauses',
      date: '2026-11-28',
      summary: 'A practical checklist for reviewing turnover windows, prior experience definitions, EMD exemptions, and technical envelope checklists.',
    },
    {
      title: 'Margin vs. Markup in Infrastructure & EPC Bid Costing',
      date: '2026-11-15',
      summary: 'Why confusing markup with gross margin distorts BOQ profitability and how sensitivity modeling protects project cash flow.',
    },
  ];
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-12 sm:px-6 space-y-6">
        <h1 className="text-3xl font-bold">TenderIQ Insights & Procurement Blog</h1>
        <div className="space-y-4">
          {articles.map((a) => (
            <Card key={a.title}>
              <div className="text-xs text-slate-500">{a.date}</div>
              <h2 className="mt-1 text-lg font-semibold">{a.title}</h2>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{a.summary}</p>
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
