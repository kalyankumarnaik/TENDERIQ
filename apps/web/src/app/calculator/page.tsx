'use client';

import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { calculateSmartBid, formatINR } from '@tenderiq/utils';
import { apiFetch, API_BASE } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function CalculatorPage() {
  const qc = useQueryClient();
  const [selectedWsId, setSelectedWsId] = useState('');
  const [inputs, setInputs] = useState({
    name: 'Expected Bid Estimate',
    scenarioType: 'EXPECTED' as 'CONSERVATIVE' | 'EXPECTED' | 'OPTIMISTIC' | 'CUSTOM',
    pricingMode: 'MARGIN' as 'MARGIN' | 'MARKUP',
    materialCost: 1200000,
    labourCost: 450000,
    equipmentCost: 150000,
    transportationCost: 80000,
    subcontractorCost: 200000,
    adminExpenses: 90000,
    insuranceCost: 35000,
    financingCost: 40000,
    overheadPct: 10,
    contingencyPct: 5,
    taxPct: 18,
    profitPct: 12,
  });

  const [boqItem, setBoqItem] = useState({
    itemCode: 'BOQ-01',
    description: '',
    unit: 'Nos',
    quantity: 1,
    materialRate: 0,
    labourRate: 0,
  });

  const { data: workspaces } = useQuery({
    queryKey: ['bid-workspaces'],
    queryFn: () => apiFetch<Array<{ id: string; title: string }>>('/bids'),
  });

  const activeWs = selectedWsId || workspaces?.[0]?.id || '';

  const { data: wsDetail } = useQuery({
    queryKey: ['bid-workspace-detail', activeWs],
    enabled: Boolean(activeWs),
    queryFn: () =>
      apiFetch<{
        boqItems: Array<{
          id: string;
          itemCode?: string;
          description: string;
          unit: string;
          quantity: string | number;
          unitRate: string | number;
          taxPct: string | number;
          lineTotalWithTax: string | number;
        }>;
      }>(`/bids/${activeWs}`),
  });

  const result = useMemo(() => calculateSmartBid(inputs), [inputs]);

  const sensitivity = useMemo(() => {
    return [
      { label: 'Material +10%', mat: 1.1, lab: 1.0 },
      { label: 'Labour +10%', mat: 1.0, lab: 1.1 },
      { label: 'Conservative (+10% Both)', mat: 1.1, lab: 1.1 },
      { label: 'Optimistic (-5% Material)', mat: 0.95, lab: 1.0 },
    ].map((s) => ({
      label: s.label,
      ...calculateSmartBid({
        ...inputs,
        materialCost: inputs.materialCost * s.mat,
        labourCost: inputs.labourCost * s.lab,
      }),
    }));
  }, [inputs]);

  const saveCalcMut = useMutation({
    mutationFn: () =>
      apiFetch(`/bids/${activeWs}/calculations`, {
        method: 'POST',
        body: JSON.stringify(inputs),
      }),
    onSuccess: () => toast.success('Bid calculation & sensitivity scenarios saved to workspace'),
    onError: (e: Error) => toast.error(e.message),
  });

  const addBoqMut = useMutation({
    mutationFn: () =>
      apiFetch(`/bids/${activeWs}/boq`, {
        method: 'POST',
        body: JSON.stringify(boqItem),
      }),
    onSuccess: () => {
      toast.success('BOQ line item added');
      setBoqItem({ ...boqItem, description: '' });
      qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeWs] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const numField = (label: string, key: keyof typeof inputs) => (
    <div>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">{label}</label>
      <input
        type="number"
        min={0}
        step="any"
        value={inputs[key] as number}
        onChange={(e) => setInputs({ ...inputs, [key]: Number(e.target.value) || 0 })}
        className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm tabular-nums dark:border-slate-700 dark:bg-slate-900"
      />
    </div>
  );

  return (
    <AppShell title="Smart Bid Calculator & BOQ Manager">
      <div className="space-y-6">
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="lg:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">Project Cost Assumptions</h2>
              <div className="flex gap-2">
                {(['MARGIN', 'MARKUP'] as const).map((m) => (
                  <Button
                    key={m}
                    size="sm"
                    variant={inputs.pricingMode === m ? 'primary' : 'outline'}
                    onClick={() => setInputs({ ...inputs, pricingMode: m })}
                  >
                    {m} Mode
                  </Button>
                ))}
              </div>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {numField('Material Costs (INR)', 'materialCost')}
              {numField('Labour Costs (INR)', 'labourCost')}
              {numField('Equipment Costs (INR)', 'equipmentCost')}
              {numField('Transportation (INR)', 'transportationCost')}
              {numField('Subcontractor Costs (INR)', 'subcontractorCost')}
              {numField('Admin Expenses (INR)', 'adminExpenses')}
              {numField('Insurance (INR)', 'insuranceCost')}
              {numField('Financing Cost (INR)', 'financingCost')}
              {numField('Overheads (%)', 'overheadPct')}
              {numField('Contingency Reserve (%)', 'contingencyPct')}
              {numField('GST / Applicable Tax (%)', 'taxPct')}
              {numField(`Target ${inputs.pricingMode === 'MARGIN' ? 'Margin' : 'Markup'} (%)`, 'profitPct')}
            </div>

            {workspaces && workspaces.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-4 dark:border-slate-800">
                <select
                  value={activeWs}
                  onChange={(e) => setSelectedWsId(e.target.value)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                >
                  {workspaces.map((w) => (
                    <option key={w.id} value={w.id}>{w.title}</option>
                  ))}
                </select>
                <Button size="sm" onClick={() => saveCalcMut.mutate()} disabled={!activeWs}>
                  Save Estimate to Bid Workspace
                </Button>
              </div>
            )}
          </Card>

          <Card>
            <h2 className="text-base font-semibold">Calculated Quotation</h2>
            <p className="mt-1 text-xs text-slate-500">
              Internal financial projection only — winning a tender is never guaranteed.
            </p>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Direct Cost</dt><dd className="font-medium tabular-nums">{formatINR(result.directCost)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Indirect Cost</dt><dd className="font-medium tabular-nums">{formatINR(result.indirectCost)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Overheads</dt><dd className="font-medium tabular-nums">{formatINR(result.overheadAmount)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Contingency</dt><dd className="font-medium tabular-nums">{formatINR(result.contingencyAmount)}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                <dt className="font-semibold">Total Estimated Cost</dt>
                <dd className="font-semibold tabular-nums">{formatINR(result.totalEstimatedCost)}</dd>
              </div>
              <div className="flex justify-between"><dt className="text-slate-500">Estimated Profit</dt><dd className="font-semibold text-[#16A34A] tabular-nums">{formatINR(result.estimatedProfit)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Suggested Quote (Excl. Tax)</dt><dd className="font-semibold tabular-nums">{formatINR(result.suggestedInternalQuotation)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Applicable Tax</dt><dd className="font-medium tabular-nums">{formatINR(result.applicableTaxAmount)}</dd></div>
              <div className="flex justify-between rounded-lg bg-blue-50 p-3 text-[#1D4ED8] dark:bg-blue-950/50 dark:text-blue-300">
                <dt className="font-bold">Final Estimated Bid</dt>
                <dd className="font-bold tabular-nums">{formatINR(result.finalEstimatedBidAmount)}</dd>
              </div>
            </dl>
          </Card>
        </div>

        {/* Sensitivity Analysis */}
        <Card>
          <h3 className="text-base font-semibold">Sensitivity Analysis</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800">
                  <th className="py-2">Scenario</th>
                  <th className="py-2">Total Cost</th>
                  <th className="py-2">Estimated Profit</th>
                  <th className="py-2">Final Bid Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                {sensitivity.map((s) => (
                  <tr key={s.label}>
                    <td className="py-2 font-medium">{s.label}</td>
                    <td className="py-2">{formatINR(s.totalEstimatedCost)}</td>
                    <td className="py-2 text-[#16A34A]">{formatINR(s.estimatedProfit)}</td>
                    <td className="py-2 font-semibold">{formatINR(s.finalEstimatedBidAmount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        {/* BOQ Management */}
        {activeWs && (
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold">Bill of Quantities (BOQ)</h3>
              <a href={`${API_BASE}/bids/${activeWs}/boq/export`} target="_blank" rel="noreferrer">
                <Button size="sm" variant="outline">Export BOQ (.xlsx)</Button>
              </a>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (boqItem.description.trim()) addBoqMut.mutate();
              }}
              className="mt-4 grid gap-2 sm:grid-cols-6"
            >
              <input
                placeholder="Item Code"
                value={boqItem.itemCode}
                onChange={(e) => setBoqItem({ ...boqItem, itemCode: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                required
                placeholder="Item Description *"
                value={boqItem.description}
                onChange={(e) => setBoqItem({ ...boqItem, description: e.target.value })}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                min={0.01}
                step="any"
                placeholder="Qty"
                value={boqItem.quantity}
                onChange={(e) => setBoqItem({ ...boqItem, quantity: Number(e.target.value) })}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <input
                type="number"
                min={0}
                placeholder="Material Rate"
                value={boqItem.materialRate}
                onChange={(e) => setBoqItem({ ...boqItem, materialRate: Number(e.target.value) })}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              />
              <Button size="sm" type="submit">Add BOQ Line</Button>
            </form>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800">
                    <th className="py-2">Code</th>
                    <th className="py-2">Description</th>
                    <th className="py-2">Qty</th>
                    <th className="py-2">Unit Rate</th>
                    <th className="py-2">Total (Incl. GST)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 tabular-nums">
                  {(wsDetail?.boqItems ?? []).map((item) => (
                    <tr key={item.id}>
                      <td className="py-2">{item.itemCode}</td>
                      <td className="py-2">{item.description}</td>
                      <td className="py-2">{Number(item.quantity)} {item.unit}</td>
                      <td className="py-2">{formatINR(item.unitRate)}</td>
                      <td className="py-2 font-semibold">{formatINR(item.lineTotalWithTax)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
