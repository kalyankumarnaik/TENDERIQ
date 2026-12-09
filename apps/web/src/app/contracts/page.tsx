'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatINR } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function ContractsPage() {
  const qc = useQueryClient();
  const [txn, setTxn] = useState({ txnType: 'EMD', direction: 'OUTFLOW', amountInr: '', referenceNote: '' });

  const { data: contracts } = useQuery({
    queryKey: ['contracts'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          contractNumber: string;
          title: string;
          clientAuthority: string;
          contractValueInr: string | number;
          status: string;
          completionPct: number;
        }>
      >('/contracts'),
  });

  const { data: ledger } = useQuery({
    queryKey: ['finance-ledger'],
    queryFn: () =>
      apiFetch<{
        disclaimer: string;
        summary: { totalOutflowInr: number; totalInflowInr: number; netPositionInr: number };
        transactions: Array<{
          id: string;
          txnType: string;
          direction: string;
          amountInr: string | number;
          isEstimate: boolean;
          referenceNote?: string;
        }>;
      }>('/contracts/finance/ledger'),
  });

  const addTxnMut = useMutation({
    mutationFn: () =>
      apiFetch('/contracts/finance/transactions', {
        method: 'POST',
        body: JSON.stringify({
          ...txn,
          amountInr: Number(txn.amountInr),
          isEstimate: false,
        }),
      }),
    onSuccess: () => {
      toast.success('Financial entry recorded');
      setTxn({ ...txn, amountInr: '', referenceNote: '' });
      qc.invalidateQueries({ queryKey: ['finance-ledger'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Contracts & Financial Tracking">
      <div className="space-y-6">
        {ledger && (
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <div className="text-xs text-slate-500">Total Recorded Inflows</div>
              <div className="mt-1 text-xl font-bold text-[#16A34A] tabular-nums">{formatINR(ledger.summary.totalInflowInr)}</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Total Recorded Outflows (EMD/Fees/Costs)</div>
              <div className="mt-1 text-xl font-bold text-[#DC2626] tabular-nums">{formatINR(ledger.summary.totalOutflowInr)}</div>
            </Card>
            <Card>
              <div className="text-xs text-slate-500">Net Position</div>
              <div className="mt-1 text-xl font-bold tabular-nums">{formatINR(ledger.summary.netPositionInr)}</div>
            </Card>
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <h2 className="text-base font-semibold">Record EMD, Tender Fee, or Project Expense</h2>
            <p className="mt-1 text-xs text-slate-500">
              {ledger?.disclaimer || 'Manual ledger only — TenderIQ never initiates banking transactions.'}
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                addTxnMut.mutate();
              }}
              className="mt-4 grid gap-3 sm:grid-cols-2"
            >
              <select
                value={txn.txnType}
                onChange={(e) => setTxn({ ...txn, txnType: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="EMD">EMD Deposit</option>
                <option value="TENDER_FEE">Tender Fee</option>
                <option value="BG_MARGIN">Bank Guarantee Margin</option>
                <option value="BID_PREP">Bid Preparation Cost</option>
                <option value="RECEIVABLE">Invoice Receivable</option>
                <option value="REFUND">EMD / Retention Refund</option>
              </select>
              <select
                value={txn.direction}
                onChange={(e) => setTxn({ ...txn, direction: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="OUTFLOW">Outflow (Expense / Deposit)</option>
                <option value="INFLOW">Inflow (Receipt / Refund)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                placeholder="Amount (INR)"
                value={txn.amountInr}
                onChange={(e) => setTxn({ ...txn, amountInr: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                placeholder="Reference / Note"
                value={txn.referenceNote}
                onChange={(e) => setTxn({ ...txn, referenceNote: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <div className="sm:col-span-2">
                <Button size="sm" type="submit">Record Entry</Button>
              </div>
            </form>
          </Card>

          <Card>
            <h2 className="text-base font-semibold">Awarded Contracts</h2>
            <div className="mt-4 space-y-2.5 text-xs">
              {(contracts ?? []).length === 0 && (
                <p className="text-slate-500">No awarded contracts logged yet.</p>
              )}
              {(contracts ?? []).map((c) => (
                <div key={c.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold">{c.contractNumber}: {c.title}</span>
                    <Badge tone="green">{c.status}</Badge>
                  </div>
                  <div className="mt-1 text-slate-500">
                    {c.clientAuthority} · Value: {formatINR(c.contractValueInr)} · Progress: {c.completionPct}%
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </AppShell>
  );
}
