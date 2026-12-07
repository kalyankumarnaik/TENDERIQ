'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatINR } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card, ProvenanceBadge } from '@/components/ui';
import { toast } from 'sonner';

export default function SupplyChainPage() {
  const qc = useQueryClient();
  const [supplier, setSupplier] = useState({ name: '', category: 'Electrical & Solar', gstNumber: '', location: '' });
  const [rfqTitle, setRfqTitle] = useState('');

  const { data: suppliers } = useQuery({
    queryKey: ['suppliers'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          name: string;
          category: string;
          location?: string;
          verificationStatus: string;
          riskIndicator: string;
        }>
      >('/supply-chain/suppliers'),
  });

  const { data: rfqs } = useQuery({
    queryKey: ['rfqs'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          referenceCode: string;
          title: string;
          status: string;
          quotations: Array<{ id: string; totalAmountInr: string | number; supplier: { name: string } }>;
        }>
      >('/supply-chain/rfqs'),
  });

  const addSupplierMut = useMutation({
    mutationFn: () =>
      apiFetch('/supply-chain/suppliers', { method: 'POST', body: JSON.stringify(supplier) }),
    onSuccess: () => {
      toast.success('Supplier added');
      setSupplier({ name: '', category: 'Electrical & Solar', gstNumber: '', location: '' });
      qc.invalidateQueries({ queryKey: ['suppliers'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const addRfqMut = useMutation({
    mutationFn: () =>
      apiFetch('/supply-chain/rfqs', {
        method: 'POST',
        body: JSON.stringify({
          title: rfqTitle,
          items: [{ description: 'Project Material Lot', unit: 'Lot', quantity: 1 }],
        }),
      }),
    onSuccess: () => {
      toast.success('Private RFQ created');
      setRfqTitle('');
      qc.invalidateQueries({ queryKey: ['rfqs'] });
    },
  });

  return (
    <AppShell title="Suppliers & Private RFQs">
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="text-base font-semibold">Supplier Directory</h2>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              addSupplierMut.mutate();
            }}
            className="mt-4 grid gap-2 sm:grid-cols-2"
          >
            <input
              required
              placeholder="Supplier Name *"
              value={supplier.name}
              onChange={(e) => setSupplier({ ...supplier, name: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              required
              placeholder="Category *"
              value={supplier.category}
              onChange={(e) => setSupplier({ ...supplier, category: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              placeholder="Location"
              value={supplier.location}
              onChange={(e) => setSupplier({ ...supplier, location: e.target.value })}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <Button type="submit" size="sm">Add Supplier</Button>
          </form>

          <div className="mt-4 space-y-2 text-xs">
            {(suppliers ?? []).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <div className="font-semibold text-sm">{s.name}</div>
                  <div className="text-slate-500">{s.category} · {s.location || 'India'}</div>
                </div>
                <ProvenanceBadge kind={s.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'SELF_DECLARED'} />
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Private Request for Quotations (RFQs)</h2>
          <p className="mt-1 text-xs text-slate-500">
            Quotations remain strictly confidential to authorized organization participants.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (rfqTitle.trim()) addRfqMut.mutate();
            }}
            className="mt-4 flex gap-2"
          >
            <input
              required
              placeholder="New RFQ Title..."
              value={rfqTitle}
              onChange={(e) => setRfqTitle(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <Button type="submit" size="sm">Create RFQ</Button>
          </form>

          <div className="mt-4 space-y-3 text-xs">
            {(rfqs ?? []).map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{r.referenceCode}: {r.title}</span>
                  <Badge tone="blue">{r.status}</Badge>
                </div>
                {r.quotations.length > 0 && (
                  <div className="mt-2 space-y-1">
                    {r.quotations.map((q) => (
                      <div key={q.id} className="flex justify-between text-slate-600 dark:text-slate-400">
                        <span>{q.supplier.name}</span>
                        <span className="tabular-nums font-medium">{formatINR(q.totalAmountInr)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
