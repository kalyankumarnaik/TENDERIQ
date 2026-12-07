'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery, useMutation } from '@tanstack/react-query';
import {
  Search,
  Bookmark,
  Download,
  ExternalLink,
  GitCompare,
  Sparkles,
  Filter,
} from 'lucide-react';
import { INDIAN_STATES, TENDER_CATEGORIES } from '@tenderiq/config';
import { formatIndianCompact, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch, API_BASE } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { Badge, Button, Card, EmptyState, ProvenanceBadge, SkeletonCard } from '@/components/ui';
import { toast } from 'sonner';

interface TenderItem {
  id: string;
  referenceNumber: string;
  slug: string;
  title: string;
  issuingAuthorityName?: string;
  departmentName?: string;
  governmentLevel?: string;
  state?: string;
  estimatedValue?: string | number | null;
  emdAmount?: string | number | null;
  closingDate?: string | null;
  hasCorrigendum: boolean;
  officialSourceUrl?: string | null;
  lastSyncedAt: string;
  isDemo: boolean;
  category?: { name: string; slug: string } | null;
  source?: { name: string; baseUrl: string };
}

export function TenderExplorer({
  presetLevel,
  heading = 'Search Government & PSU Tenders',
}: {
  presetLevel?: string;
  heading?: string;
}) {
  const searchParams = useSearchParams();
  const { user } = useAuth();

  const [q, setQ] = useState(searchParams.get('q') || '');
  const [state, setState] = useState(searchParams.get('state') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [status, setStatus] = useState('');
  const [maxEmd, setMaxEmd] = useState('');
  const [onlyCorrigendum, setOnlyCorrigendum] = useState(false);
  const [sortBy, setSortBy] = useState<'closingDate' | 'publicationDate' | 'estimatedValue'>('closingDate');
  const [page, setPage] = useState(1);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparisonData, setComparisonData] = useState<Array<Record<string, unknown>> | null>(null);

  const queryString = (() => {
    const p = new URLSearchParams();
    if (q) p.set('q', q);
    if (state) p.set('state', state);
    if (category) p.set('category', category);
    if (presetLevel) p.set('governmentLevel', presetLevel);
    if (status) p.set('status', status);
    if (maxEmd) p.set('maxEmd', maxEmd);
    if (onlyCorrigendum) p.set('hasCorrigendum', 'true');
    p.set('sortBy', sortBy);
    p.set('page', String(page));
    p.set('limit', '12');
    return p.toString();
  })();

  const { data, isLoading, error } = useQuery({
    queryKey: ['tenders', queryString],
    queryFn: () =>
      apiFetch<{
        items: TenderItem[];
        pagination: { page: number; total: number; totalPages: number };
      }>(`/tenders?${queryString}`, { skipAuth: true }),
  });

  const saveMutation = useMutation({
    mutationFn: (tenderId: string) =>
      apiFetch(`/tenders/${tenderId}/save`, { method: 'POST', body: JSON.stringify({}) }),
    onSuccess: () => toast.success('Tender saved to your workspace'),
    onError: (err: Error) => toast.error(err.message),
  });

  const runCompare = async () => {
    if (compareIds.length < 2) {
      toast.info('Select at least 2 tenders to compare side by side.');
      return;
    }
    try {
      const res = await apiFetch<Array<Record<string, unknown>>>('/tenders/compare', {
        method: 'POST',
        body: JSON.stringify({ tenderIds: compareIds }),
        skipAuth: true,
      });
      setComparisonData(res);
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const toggleCompare = (id: string) => {
    setCompareIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev,
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-[#0F172A] dark:text-white">{heading}</h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Showing verified source provenance and last synchronization timestamps. Missing fields are explicitly marked Not Disclosed.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {compareIds.length >= 2 && (
            <Button size="sm" variant="secondary" onClick={runCompare}>
              <GitCompare className="h-4 w-4" /> Compare ({compareIds.length})
            </Button>
          )}
          <a href={`${API_BASE}/tenders/export/csv?${queryString}`} target="_blank" rel="noreferrer">
            <Button size="sm" variant="outline">
              <Download className="h-4 w-4" /> Export CSV
            </Button>
          </a>
        </div>
      </div>

      {/* Filters */}
      <Card className="mt-6">
        <div className="grid gap-3 md:grid-cols-6">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Keyword, ref number, department..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
            />
          </div>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All Categories</option>
            {TENDER_CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>{c.name}</option>
            ))}
          </select>
          <select
            value={state}
            onChange={(e) => {
              setState(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">All States</option>
            {INDIAN_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <input
            type="number"
            value={maxEmd}
            onChange={(e) => setMaxEmd(e.target.value)}
            placeholder="Max EMD (INR)"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="closingDate">Sort: Closing Soon</option>
            <option value="publicationDate">Sort: Latest Published</option>
            <option value="estimatedValue">Sort: Highest Value</option>
          </select>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-4 text-xs">
          <label className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={onlyCorrigendum}
              onChange={(e) => setOnlyCorrigendum(e.target.checked)}
            />
            <span>With Corrigenda Only</span>
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="rounded border border-slate-200 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
          >
            <option value="">Active & Corrigenda</option>
            <option value="CLOSED">Closed Tenders</option>
            <option value="AWARDED">Awarded Tenders</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setQ('');
              setState('');
              setCategory('');
              setMaxEmd('');
              setOnlyCorrigendum(false);
              setStatus('');
            }}
            className="inline-flex items-center gap-1 text-[#2563EB] hover:underline"
          >
            <Filter className="h-3 w-3" /> Reset Filters
          </button>
        </div>
      </Card>

      {/* Comparison Modal/Panel */}
      {comparisonData && (
        <Card className="mt-6 border-[#2563EB]">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">Side-by-Side Tender Comparison</h2>
            <Button size="sm" variant="ghost" onClick={() => setComparisonData(null)}>Close</Button>
          </div>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2 pr-4">Metric</th>
                  {comparisonData.map((c) => (
                    <th key={String(c.id)} className="py-2 pr-4 font-semibold">{String(c.referenceNumber)}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                <tr><td className="py-2 pr-4 text-slate-500">Title</td>{comparisonData.map((c) => <td key={String(c.id)} className="py-2 pr-4">{String(c.title)}</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">State</td>{comparisonData.map((c) => <td key={String(c.id)} className="py-2 pr-4">{String(c.state)}</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">Est. Value</td>{comparisonData.map((c) => <td key={String(c.id)} className="py-2 pr-4 tabular-nums">{formatIndianCompact(c.estimatedValue as number)}</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">EMD</td>{comparisonData.map((c) => <td key={String(c.id)} className="py-2 pr-4 tabular-nums">{formatIndianCompact(c.emdAmount as number)}</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">Min Turnover Req.</td>{comparisonData.map((c) => <td key={String(c.id)} className="py-2 pr-4 tabular-nums">{Number(c.minTurnoverRequired) > 0 ? formatIndianCompact(Number(c.minTurnoverRequired)) : 'Not Disclosed'}</td>)}</tr>
                <tr><td className="py-2 pr-4 text-slate-500">Mandatory Reqs</td>{comparisonData.map((c) => <td key={String(c.id)} className="py-2 pr-4">{String(c.mandatoryRequirementsCount)}</td>)}</tr>
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Results */}
      <div className="mt-6 space-y-4">
        {isLoading && (
          <div className="grid gap-4 md:grid-cols-2">
            <SkeletonCard />
            <SkeletonCard />
          </div>
        )}
        {error && (
          <Card className="border-red-300 text-sm text-red-600">
            Unable to load tenders: {(error as Error).message}
          </Card>
        )}
        {!isLoading && data && data.items.length === 0 && (
          <EmptyState
            title="No matching tenders found"
            description="Adjust your filters or import an authorized tender document/CSV in your workspace."
            action={
              <Link href="/ingestion">
                <Button size="sm">Import Tender or Upload NIT</Button>
              </Link>
            }
          />
        )}

        {(data?.items ?? []).map((t) => (
          <Card key={t.id} className="transition-shadow hover:shadow-md">
            <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  {t.isDemo && <ProvenanceBadge kind="DEMO" />}
                  {t.hasCorrigendum && <Badge tone="amber">Corrigendum Issued</Badge>}
                  {t.category && <Badge tone="blue">{t.category.name}</Badge>}
                  {t.state && <Badge tone="neutral">{t.state}</Badge>}
                </div>

                <Link
                  href={`/tenders/${t.slug}`}
                  className="mt-2 block text-lg font-semibold text-[#0F172A] hover:text-[#2563EB] dark:text-white"
                >
                  {t.title}
                </Link>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">
                  Ref: {t.referenceNumber} · {t.issuingAuthorityName || 'Not Disclosed'} · Source: {t.source?.name || 'Manual'} · Synced: {formatISTDateTime(t.lastSyncedAt)}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs dark:border-slate-700">
                  <input
                    type="checkbox"
                    checked={compareIds.includes(t.id)}
                    onChange={() => toggleCompare(t.id)}
                  />
                  Compare
                </label>
                {user && (
                  <Button size="sm" variant="outline" onClick={() => saveMutation.mutate(t.id)}>
                    <Bookmark className="h-3.5 w-3.5" /> Save
                  </Button>
                )}
                <Link href={`/tenders/${t.slug}`}>
                  <Button size="sm">View Details</Button>
                </Link>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-4 border-t border-slate-100 pt-3 text-xs dark:border-slate-800 sm:grid-cols-4">
              <div>
                <span className="text-slate-500">Estimated Value</span>
                <div className="font-semibold tabular-nums">{formatIndianCompact(t.estimatedValue)}</div>
              </div>
              <div>
                <span className="text-slate-500">Earnest Money (EMD)</span>
                <div className="font-semibold tabular-nums">{formatIndianCompact(t.emdAmount)}</div>
              </div>
              <div>
                <span className="text-slate-500">Bid Closing Date</span>
                <div className="font-semibold tabular-nums">{formatISTDateTime(t.closingDate)}</div>
              </div>
              <div>
                <span className="text-slate-500">Official Portal</span>
                <div>
                  {t.officialSourceUrl ? (
                    <a
                      href={t.officialSourceUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-medium text-[#2563EB] hover:underline"
                    >
                      Official Source <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    'Not Disclosed'
                  )}
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Pagination */}
      {data && data.pagination.totalPages > 1 && (
        <div className="mt-6 flex items-center justify-between text-sm">
          <span className="text-slate-500">
            Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total} total)
          </span>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
              Previous
            </Button>
            <Button
              size="sm"
              variant="outline"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
