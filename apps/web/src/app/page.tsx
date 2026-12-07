'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  Sparkles,
  ShieldCheck,
  Calculator,
  Briefcase,
  FolderLock,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  ExternalLink,
} from 'lucide-react';
import { INDIAN_STATES, TENDER_CATEGORIES, TENDERIQ_BRAND } from '@tenderiq/config';
import { formatIndianCompact, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Badge, Button, Card, ProvenanceBadge } from '@/components/ui';
import { toast } from 'sonner';

interface TenderSummary {
  id: string;
  referenceNumber: string;
  slug: string;
  title: string;
  issuingAuthorityName?: string;
  state?: string;
  estimatedValue?: string | number | null;
  emdAmount?: string | number | null;
  closingDate?: string | null;
  officialSourceUrl?: string | null;
  lastSyncedAt?: string;
  isDemo: boolean;
  category?: { name: string; slug: string } | null;
  source?: { name: string; baseUrl: string };
}

export default function HomePage() {
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [state, setState] = useState('');
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const { data: latestTenders } = useQuery({
    queryKey: ['landing-tenders'],
    queryFn: () => apiFetch<{ items: TenderSummary[] }>('/tenders?limit=4', { skipAuth: true }),
  });

  const { data: plans } = useQuery({
    queryKey: ['landing-plans'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          tier: string;
          name: string;
          monthlyPriceInr: string | number;
          description: string;
          isCustom: boolean;
          features: Record<string, string>;
        }>
      >('/billing/plans', { skipAuth: true }),
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (query) params.set('q', query);
    if (category) params.set('category', category);
    if (state) params.set('state', state);
    router.push(`/tenders?${params.toString()}`);
  };

  const handleNewsletter = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail.includes('@')) {
      toast.error('Please enter a valid business email address.');
      return;
    }
    toast.success('Subscribed to TenderIQ procurement briefings.');
    setNewsletterEmail('');
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="border-b border-slate-200 bg-white py-16 dark:border-slate-800 dark:bg-[#0F172A] sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <Badge tone="teal" className="mb-4">
                Independent Indian Procurement Intelligence Platform
              </Badge>
              <h1 className="text-4xl font-bold tracking-tight text-[#0F172A] dark:text-white sm:text-5xl">
                Your Next Business Opportunity Starts Here
              </h1>
              <p className="mt-4 text-lg text-slate-600 dark:text-slate-300">
                Discover government & PSU tenders, analyze NIT/RFP clauses with grounded citations,
                assess eligibility transparently, and manage bids end-to-end.
              </p>
            </div>

            {/* Intelligent Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mx-auto mt-10 max-w-5xl rounded-2xl border border-slate-200 bg-[#F8FAFC] p-3 shadow-sm dark:border-slate-700 dark:bg-[#020617]"
            >
              <div className="grid gap-3 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search tender title, NIT reference, keyword..."
                    aria-label="Search tenders"
                    className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="md:col-span-3">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    aria-label="Select category"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">All Categories</option>
                    {TENDER_CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    aria-label="Select state"
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">All States</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <Button type="submit" className="w-full py-2.5">
                    Search Tenders
                  </Button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
                <span>{TENDERIQ_BRAND.disclaimer}</span>
                <Link href="/ai-analyzer" className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline">
                  <Sparkles className="h-3.5 w-3.5" /> Analyze an NIT/RFP PDF with AI
                </Link>
              </div>
            </form>
          </div>
        </section>

        {/* Latest Available Tenders */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold text-[#0F172A] dark:text-white">Latest Indexed Opportunities</h2>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Every record displays source provenance, synchronization timestamp, and official portal links.
              </p>
            </div>
            <Link href="/tenders">
              <Button variant="outline" size="sm">
                Explore All Tenders <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {(latestTenders?.items ?? []).map((t) => (
              <Card key={t.id} className="flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    {t.isDemo && <ProvenanceBadge kind="DEMO" />}
                    {t.category && <Badge tone="blue">{t.category.name}</Badge>}
                    {t.state && <Badge tone="neutral">{t.state}</Badge>}
                  </div>
                  <Link href={`/tenders/${t.slug}`} className="mt-3 block text-base font-semibold text-[#0F172A] hover:text-[#2563EB] dark:text-white">
                    {t.title}
                  </Link>
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Ref: {t.referenceNumber} · {t.issuingAuthorityName || 'Not Disclosed'}
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <div>
                    <span className="text-slate-500">Est. Value</span>
                    <div className="font-semibold tabular-nums">{formatIndianCompact(t.estimatedValue)}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">EMD</span>
                    <div className="font-semibold tabular-nums">{formatIndianCompact(t.emdAmount)}</div>
                  </div>
                  <div>
                    <span className="text-slate-500">Closing</span>
                    <div className="font-semibold tabular-nums">
                      {t.closingDate ? formatISTDateTime(t.closingDate).split(',')[0] : 'Not Disclosed'}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* Popular Categories */}
        <section className="border-y border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="text-2xl font-bold text-[#0F172A] dark:text-white">Popular Procurement Categories</h2>
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              {TENDER_CATEGORIES.slice(0, 12).map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/tenders?category=${cat.slug}`}
                  className="rounded-lg border border-slate-200 bg-[#F8FAFC] p-3 text-sm font-medium text-slate-800 transition-colors hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200"
                >
                  {cat.name}
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* AI Eligibility Demonstration (Explicitly Labeled Demonstration) */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
            <div>
              <ProvenanceBadge kind="DEMO" />
              <h2 className="mt-3 text-2xl font-bold text-[#0F172A] dark:text-white">
                Explainable AI Eligibility & Clause Grounding
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                TenderIQ compares extracted NIT clauses against your verified business profile—turnover,
                ISO certifications, contractor licenses, and past project value—without ever hiding
                mandatory eligibility failures behind an aggregate score.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-slate-700 dark:text-slate-300">
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Every extracted requirement linked to page & section</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Missing evidence explicitly flagged for human verification</li>
                <li className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-[#16A34A]" /> Prompt-injection isolated document ingestion</li>
              </ul>
            </div>

            <Card className="border-teal-200 dark:border-teal-900">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
                <span className="text-sm font-semibold">Sample Eligibility Breakdown (Demonstration)</span>
                <Badge tone="amber">CONDITIONAL GAPS</Badge>
              </div>
              <div className="mt-4 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-3 rounded-lg bg-green-50 p-3 dark:bg-green-950/30">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">ISO/IEC 27001 Certification (p.14, Sec 3.4)</div>
                    <div className="text-slate-600 dark:text-slate-300">Evidence: Recorded in Business Profile</div>
                  </div>
                  <Badge tone="green">MEETS</Badge>
                </div>
                <div className="flex items-start justify-between gap-3 rounded-lg bg-amber-50 p-3 dark:bg-amber-950/30">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">Audited FY 2024-25 CA Turnover Certificate (p.12, Sec 3.2)</div>
                    <div className="text-slate-600 dark:text-slate-300">Action: Upload signed UDIN PDF to Vault</div>
                  </div>
                  <Badge tone="amber">EVIDENCE MISSING</Badge>
                </div>
                <div className="flex items-start justify-between gap-3 rounded-lg bg-red-50 p-3 dark:bg-red-950/30">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">Mandatory Class-A Electrical License (Sample Check)</div>
                    <div className="text-slate-600 dark:text-slate-300">Mandatory gap surfaced prominently — never masked</div>
                  </div>
                  <Badge tone="red">DOES NOT MEET</Badge>
                </div>
              </div>
            </Card>
          </div>
        </section>

        {/* Bid Workflow & Platform Pillars */}
        <section className="border-y border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="mx-auto max-w-7xl px-4 sm:px-6">
            <h2 className="text-center text-2xl font-bold text-[#0F172A] dark:text-white">
              End-to-End Bid Execution Suite
            </h2>
            <div className="mt-8 grid gap-5 md:grid-cols-4">
              {[
                {
                  icon: Briefcase,
                  title: 'Kanban Bid Workspace',
                  desc: '17-stage workflow from Discovery to Award with tasks, approvals, and corrigendum alerts.',
                },
                {
                  icon: Calculator,
                  title: 'Smart Costing & BOQ',
                  desc: 'Margin vs. markup modeling, sensitivity analysis, and XLSX/CSV BOQ import & export.',
                },
                {
                  icon: FolderLock,
                  title: 'Private Document Vault',
                  desc: 'Encrypted private storage with expiry reminders and short-lived signed access URLs.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Ethical Governance',
                  desc: 'Human approval gates on proposals, zero fabricated credentials, and strict tenant isolation.',
                },
              ].map((f) => {
                const Icon = f.icon;
                return (
                  <Card key={f.title}>
                    <Icon className="h-6 w-6 text-[#2563EB]" />
                    <h3 className="mt-3 text-base font-semibold text-[#0F172A] dark:text-white">{f.title}</h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{f.desc}</p>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Pricing Preview */}
        <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold text-[#0F172A] dark:text-white">Transparent Subscription Plans</h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Configurable plans designed for solo MSME bidders, growing contractors, and enterprise teams.
            </p>
          </div>
          <div className="mt-8 grid gap-5 md:grid-cols-4">
            {(plans ?? []).slice(0, 4).map((p) => (
              <Card key={p.id} className="flex flex-col justify-between">
                <div>
                  <div className="text-sm font-semibold text-[#2563EB]">{p.name}</div>
                  <div className="mt-2 text-3xl font-bold tabular-nums text-[#0F172A] dark:text-white">
                    {Number(p.monthlyPriceInr) === 0 ? 'Free' : `₹${Number(p.monthlyPriceInr).toLocaleString('en-IN')}`}
                    {Number(p.monthlyPriceInr) > 0 && <span className="text-xs font-normal text-slate-500">/mo</span>}
                  </div>
                  <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{p.description}</p>
                  <ul className="mt-4 space-y-2 text-xs text-slate-700 dark:text-slate-300">
                    {Object.values(p.features || {}).map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Link href="/register" className="mt-6 block">
                  <Button variant={p.tier === 'PROFESSIONAL' ? 'primary' : 'outline'} className="w-full" size="sm">
                    Choose {p.name}
                  </Button>
                </Link>
              </Card>
            ))}
          </div>
        </section>

        {/* FAQs + Newsletter */}
        <section className="border-t border-slate-200 bg-white py-14 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="mx-auto grid max-w-7xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
            <div>
              <h2 className="text-2xl font-bold text-[#0F172A] dark:text-white">Frequently Asked Questions</h2>
              <div className="mt-5 space-y-4">
                {[
                  {
                    q: 'Is TenderIQ an official government procurement portal?',
                    a: 'No. TenderIQ is an independent business assistance platform. Always verify official NITs and submit bids through authorized portals like eprocure.gov.in, gem.gov.in, or ireps.gov.in.',
                  },
                  {
                    q: 'How does TenderIQ handle tender data from CPPP, GeM, or State portals?',
                    a: 'We respect portal terms of use and never bypass CAPTCHAs or access restrictions. Users can upload NIT PDFs/DOCX/XLSX directly, import authorized CSV feeds, or connect licensed data APIs.',
                  },
                  {
                    q: 'Are our bid prices and vault documents kept confidential?',
                    a: 'Yes. All bid workspaces, BOQs, and document vault files are tenant-isolated by organization, stored privately, and accessed via short-lived signed URLs.',
                  },
                ].map((faq) => (
                  <div key={faq.q} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                      <HelpCircle className="h-4 w-4 text-[#2563EB]" />
                      {faq.q}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600 dark:text-slate-400">{faq.a}</p>
                  </div>
                ))}
              </div>
            </div>

            <Card className="flex flex-col justify-center">
              <h3 className="text-xl font-bold text-[#0F172A] dark:text-white">
                Procurement Intelligence Digest
              </h3>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                Receive weekly procurement guides, GFR compliance updates, and platform releases.
              </p>
              <form onSubmit={handleNewsletter} className="mt-5 flex flex-col gap-3 sm:flex-row">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="you@company.in"
                  aria-label="Newsletter email"
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                />
                <Button type="submit">Subscribe</Button>
              </form>
              <div className="mt-6 flex items-center gap-3 text-xs text-slate-500">
                <AlertCircle className="h-4 w-4 text-[#14B8A6]" />
                <span>Need enterprise integration? <Link href="/contact" className="text-[#2563EB] underline">Contact our team</Link>.</span>
              </div>
            </Card>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
