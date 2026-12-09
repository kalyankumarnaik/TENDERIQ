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
  HelpCircle,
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
  isDemo: boolean;
  category?: { name: string; slug: string } | null;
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
        {/* Clean Hero */}
        <section className="border-b border-slate-200/80 bg-white py-20 dark:border-slate-800 dark:bg-[#0F172A] sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="mx-auto max-w-3xl text-center">
              <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-[#14B8A6]" />
                Independent Indian Procurement Intelligence
              </div>
              <h1 className="mt-5 text-4xl font-bold tracking-tight text-[#0F172A] dark:text-white sm:text-5xl sm:leading-[1.12]">
                Your Next Business Opportunity Starts Here
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-600 dark:text-slate-300 sm:text-lg">
                Discover tenders, decode NIT requirements with grounded citations, verify eligibility honestly, and price bids with confidence.
              </p>
            </div>

            {/* Unified Search Bar */}
            <form
              onSubmit={handleSearch}
              className="mx-auto mt-10 max-w-4xl rounded-2xl border border-slate-200 bg-[#F8FAFC] p-2.5 shadow-sm dark:border-slate-700 dark:bg-[#020617]"
            >
              <div className="grid gap-2 md:grid-cols-12">
                <div className="relative md:col-span-5">
                  <Search className="absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Search tender title, NIT reference, keyword..."
                    aria-label="Search tenders"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div className="md:col-span-3">
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    aria-label="Select category"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">All Categories</option>
                    {TENDER_CATEGORIES.map((c) => (
                      <option key={c.slug} value={c.slug}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <select
                    value={state}
                    onChange={(e) => setState(e.target.value)}
                    aria-label="Select state"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                  >
                    <option value="">All States</option>
                    {INDIAN_STATES.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="md:col-span-2">
                  <Button type="submit" className="h-10 w-full rounded-xl">
                    Search
                  </Button>
                </div>
              </div>
            </form>

            <div className="mx-auto mt-4 flex max-w-4xl flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
              <span>{TENDERIQ_BRAND.disclaimer}</span>
              <Link href="/ai-analyzer" className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline">
                <Sparkles className="h-3.5 w-3.5" /> Analyze NIT PDF with AI →
              </Link>
            </div>

            {/* Minimal Category Pills */}
            <div className="mx-auto mt-8 flex max-w-4xl flex-wrap items-center justify-center gap-2">
              {TENDER_CATEGORIES.slice(0, 8).map((cat) => (
                <Link
                  key={cat.slug}
                  href={`/tenders?category=${cat.slug}`}
                  className="rounded-full border border-slate-200 bg-white px-3.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-[#2563EB] hover:text-[#2563EB] dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  {cat.name}
                </Link>
              ))}
              <Link
                href="/tenders/categories"
                className="rounded-full px-3 py-1 text-xs font-medium text-[#2563EB] hover:underline"
              >
                All 27 sectors →
              </Link>
            </div>
          </div>
        </section>

        {/* Latest Indexed Opportunities */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="flex items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                Latest Indexed Opportunities
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Every record displays source provenance, sync timestamps, and official portal links.
              </p>
            </div>
            <Link href="/tenders" className="inline-flex items-center gap-1 text-sm font-medium text-[#2563EB] hover:underline">
              Explore all <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {(latestTenders?.items ?? []).map((t) => (
              <Card key={t.id} className="flex flex-col justify-between transition-colors hover:border-slate-300 dark:hover:border-slate-700">
                <div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {t.isDemo && <ProvenanceBadge kind="DEMO" />}
                    {t.category && <Badge tone="blue">{t.category.name}</Badge>}
                    {t.state && <Badge tone="neutral">{t.state}</Badge>}
                  </div>
                  <Link
                    href={`/tenders/${t.slug}`}
                    className="mt-3 block text-base font-semibold leading-snug text-[#0F172A] hover:text-[#2563EB] dark:text-white"
                  >
                    {t.title}
                  </Link>
                  <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                    {t.referenceNumber} · {t.issuingAuthorityName || 'Not Disclosed'}
                  </p>
                </div>

                <div className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-3.5 text-xs dark:border-slate-800">
                  <div>
                    <span className="text-slate-400">Est. Value</span>
                    <div className="mt-0.5 font-semibold tabular-nums">{formatIndianCompact(t.estimatedValue)}</div>
                  </div>
                  <div>
                    <span className="text-slate-400">EMD</span>
                    <div className="mt-0.5 font-semibold tabular-nums">{formatIndianCompact(t.emdAmount)}</div>
                  </div>
                  <div>
                    <span className="text-slate-400">Closing</span>
                    <div className="mt-0.5 font-semibold tabular-nums">
                      {t.closingDate ? formatISTDateTime(t.closingDate).split(',')[0] : 'Not Disclosed'}
                    </div>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        </section>

        {/* Core Workflow + Transparent AI Eligibility Demo */}
        <section className="border-y border-slate-200/80 bg-white py-16 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="grid gap-12 lg:grid-cols-2 lg:items-center">
              <div className="space-y-6">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
                    Built for Real Bid Execution
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                    From parsing complex NIT documents to modeling BOQ margins and tracking certificates—every tool works together cleanly.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    { icon: Briefcase, title: 'Kanban Workspace', desc: '17-stage pipeline with checklists & approvals.' },
                    { icon: Calculator, title: 'Smart Bid Calculator', desc: 'Margin vs. markup & sensitivity modeling.' },
                    { icon: FolderLock, title: 'Private Vault', desc: 'Encrypted storage with expiry alerts.' },
                    { icon: ShieldCheck, title: 'Strict Governance', desc: 'Human review gates & zero fake claims.' },
                  ].map((f) => {
                    const Icon = f.icon;
                    return (
                      <div key={f.title} className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-4 dark:border-slate-800 dark:bg-slate-900/60">
                        <Icon className="h-5 w-5 text-[#2563EB]" />
                        <h3 className="mt-2.5 text-sm font-semibold">{f.title}</h3>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{f.desc}</p>
                      </div>
                    );
                  })}
                </div>
              </div>

              <Card className="border-slate-200 bg-[#F8FAFC] p-6 dark:border-slate-800 dark:bg-[#020617]">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-3.5 dark:border-slate-800">
                  <div>
                    <ProvenanceBadge kind="DEMO" />
                    <h3 className="mt-2 text-sm font-semibold">Explainable Eligibility Check</h3>
                  </div>
                  <Badge tone="amber">CONDITIONAL GAPS</Badge>
                </div>
                <div className="mt-4 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">ISO/IEC 27001 Certification (p.14)</div>
                      <div className="text-slate-500">Matched in business profile</div>
                    </div>
                    <Badge tone="green">MEETS</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">Audited FY 2024-25 Turnover (p.12)</div>
                      <div className="text-slate-500">Upload CA UDIN certificate to vault</div>
                    </div>
                    <Badge tone="amber">EVIDENCE MISSING</Badge>
                  </div>
                  <div className="flex items-center justify-between gap-3 rounded-lg bg-white p-3 shadow-sm dark:bg-slate-900">
                    <div>
                      <div className="font-medium text-slate-900 dark:text-white">Mandatory Class-A License</div>
                      <div className="text-slate-500">Mandatory failures are never masked</div>
                    </div>
                    <Badge tone="red">DOES NOT MEET</Badge>
                  </div>
                </div>
              </Card>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
          <div className="text-center">
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] dark:text-white">
              Simple, Configurable Plans
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Start free and upgrade as your bidding volume and team grow.
            </p>
          </div>
          <div className="mt-8 grid gap-4 md:grid-cols-4">
            {(plans ?? []).slice(0, 4).map((p) => {
              const highlighted = p.tier === 'PROFESSIONAL';
              return (
                <Card
                  key={p.id}
                  className={
                    highlighted
                      ? 'flex flex-col justify-between border-[#2563EB] ring-1 ring-[#2563EB]/20'
                      : 'flex flex-col justify-between'
                  }
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-semibold text-[#2563EB]">{p.name}</span>
                      {highlighted && <Badge tone="blue">Popular</Badge>}
                    </div>
                    <div className="mt-3 text-3xl font-bold tabular-nums text-[#0F172A] dark:text-white">
                      {Number(p.monthlyPriceInr) === 0 ? 'Free' : `₹${Number(p.monthlyPriceInr).toLocaleString('en-IN')}`}
                      {Number(p.monthlyPriceInr) > 0 && <span className="text-xs font-normal text-slate-500">/mo</span>}
                    </div>
                    <p className="mt-2 text-xs text-slate-500">{p.description}</p>
                    <ul className="mt-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                      {Object.values(p.features || {}).map((feat) => (
                        <li key={feat} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <Link href="/register" className="mt-6 block">
                    <Button variant={highlighted ? 'primary' : 'outline'} className="w-full" size="sm">
                      Choose {p.name}
                    </Button>
                  </Link>
                </Card>
              );
            })}
          </div>
        </section>

        {/* FAQs + Newsletter */}
        <section className="border-t border-slate-200/80 bg-white py-16 dark:border-slate-800 dark:bg-[#0F172A]">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-2">
            <div className="space-y-3">
              <h2 className="text-xl font-bold text-[#0F172A] dark:text-white">Frequently Asked Questions</h2>
              {[
                {
                  q: 'Is TenderIQ an official government procurement portal?',
                  a: 'No. TenderIQ is an independent assistance platform. Always verify official NITs and submit bids on authorized portals like eprocure.gov.in, gem.gov.in, or ireps.gov.in.',
                },
                {
                  q: 'How are tenders imported into TenderIQ?',
                  a: 'Through authorized API/OGD feeds, structured CSV imports, or direct upload of official NIT PDFs/DOCX/XLSX—never via unauthorized scraping.',
                },
                {
                  q: 'Is our bid pricing and document vault confidential?',
                  a: 'Yes. All workspaces, BOQs, and vault files are strictly tenant-isolated and served via short-lived signed URLs.',
                },
              ].map((faq) => (
                <div key={faq.q} className="rounded-xl border border-slate-200/80 p-4 dark:border-slate-800">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <HelpCircle className="h-4 w-4 text-[#2563EB]" />
                    {faq.q}
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{faq.a}</p>
                </div>
              ))}
            </div>

            <Card className="flex flex-col justify-center bg-[#F8FAFC] p-6 dark:bg-[#020617]">
              <h3 className="text-lg font-bold">Procurement Briefing</h3>
              <p className="mt-1.5 text-sm text-slate-500">
                Weekly updates on public procurement compliance, BOQ best practices, and product releases.
              </p>
              <form onSubmit={handleNewsletter} className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="you@company.in"
                  aria-label="Newsletter email"
                  className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                />
                <Button type="submit" className="h-10">Subscribe</Button>
              </form>
              <p className="mt-4 text-xs text-slate-500">
                Questions? <Link href="/contact" className="text-[#2563EB] hover:underline">Contact our team</Link>.
              </p>
            </Card>
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
