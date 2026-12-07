'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function IngestionPage() {
  const qc = useQueryClient();
  const [manual, setManual] = useState({
    referenceNumber: '',
    title: '',
    authorityName: '',
    state: 'Karnataka',
    estimatedValue: '',
    emdAmount: '',
    closingDate: '',
    officialSourceUrl: 'https://eprocure.gov.in/',
    scopeOfWork: '',
  });
  const [csvText, setCsvText] = useState(
    'referenceNumber,title,authorityName,state,estimatedValue,emdAmount,officialSourceUrl\nNIT/2026/SAMPLE-01,Smart Campus Wi-Fi Upgrade,State University,Karnataka,4500000,90000,https://eprocure.gov.in/',
  );

  const { data: sources } = useQuery({
    queryKey: ['procurement-sources'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          code: string;
          name: string;
          baseUrl: string;
          ingestionMethod: string;
          isEnabled: boolean;
          termsNotes?: string;
        }>
      >('/ingestion/sources', { skipAuth: true }),
  });

  const manualMut = useMutation({
    mutationFn: () =>
      apiFetch('/ingestion/manual', {
        method: 'POST',
        body: JSON.stringify({
          ...manual,
          estimatedValue: manual.estimatedValue ? Number(manual.estimatedValue) : undefined,
          emdAmount: manual.emdAmount ? Number(manual.emdAmount) : undefined,
          closingDate: manual.closingDate ? new Date(manual.closingDate).toISOString() : undefined,
          isDemo: false,
        }),
      }),
    onSuccess: () => {
      toast.success('Tender record created via manual ingestion');
      setManual({ ...manual, referenceNumber: '', title: '', scopeOfWork: '' });
      qc.invalidateQueries({ queryKey: ['tenders'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const csvMut = useMutation({
    mutationFn: () =>
      apiFetch<{ created: number; updated: number; duplicates: number }>('/ingestion/csv', {
        method: 'POST',
        body: JSON.stringify({ csvText }),
      }),
    onSuccess: (res) => {
      toast.success(`CSV imported: ${res.created} created, ${res.updated} updated, ${res.duplicates} duplicates skipped`);
      qc.invalidateQueries({ queryKey: ['tenders'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Authorized Tender Import & Sources">
      <div className="space-y-6">
        <Card>
          <h2 className="text-base font-semibold">Procurement Source Registry & Compliance</h2>
          <p className="mt-1 text-xs text-slate-500">
            TenderIQ never bypasses CAPTCHAs or portal restrictions. Portals without open public APIs use authorized manual NIT upload or CSV import.
          </p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {(sources ?? []).map((s) => (
              <div key={s.id} className="rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{s.name}</span>
                  <Badge tone={s.isEnabled ? 'green' : 'amber'}>{s.isEnabled ? 'Enabled' : 'API Key Required'}</Badge>
                </div>
                <div className="mt-1 text-slate-500">{s.termsNotes}</div>
              </div>
            ))}
          </div>
        </Card>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-base font-semibold">Manual Tender Entry</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                manualMut.mutate();
              }}
              className="mt-4 space-y-3"
            >
              <input
                required
                placeholder="Official Tender Reference Number *"
                value={manual.referenceNumber}
                onChange={(e) => setManual({ ...manual, referenceNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                placeholder="Tender Title *"
                value={manual.title}
                onChange={(e) => setManual({ ...manual, title: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  placeholder="Issuing Authority"
                  value={manual.authorityName}
                  onChange={(e) => setManual({ ...manual, authorityName: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  placeholder="State"
                  value={manual.state}
                  onChange={(e) => setManual({ ...manual, state: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="number"
                  placeholder="Est. Value (INR)"
                  value={manual.estimatedValue}
                  onChange={(e) => setManual({ ...manual, estimatedValue: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
                <input
                  type="number"
                  placeholder="EMD (INR)"
                  value={manual.emdAmount}
                  onChange={(e) => setManual({ ...manual, emdAmount: e.target.value })}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
              <input
                type="datetime-local"
                value={manual.closingDate}
                onChange={(e) => setManual({ ...manual, closingDate: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <textarea
                rows={3}
                placeholder="Scope of work..."
                value={manual.scopeOfWork}
                onChange={(e) => setManual({ ...manual, scopeOfWork: e.target.value })}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <Button type="submit" disabled={manualMut.isPending}>Import Manual Tender</Button>
            </form>
          </Card>

          <Card>
            <h2 className="text-base font-semibold">Authorized CSV Bulk Import</h2>
            <p className="mt-1 text-xs text-slate-500">
              Paste authorized tender export CSV rows (automatically deduplicates by reference number & content hash).
            </p>
            <textarea
              rows={9}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="mt-4 w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-900"
            />
            <Button className="mt-3" onClick={() => csvMut.mutate()} disabled={csvMut.isPending}>
              Run CSV Ingestion Pipeline
            </Button>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
