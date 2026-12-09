'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2 } from 'lucide-react';
import { formatINR, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function BillingPage() {
  const qc = useQueryClient();

  const { data: plans } = useQuery({
    queryKey: ['billing-plans'],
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

  const { data: current } = useQuery({
    queryKey: ['current-subscription'],
    queryFn: () =>
      apiFetch<{
        subscription: { status: string; currentPeriodEnd: string; cancelAtPeriodEnd: boolean; plan: { name: string; tier: string } } | null;
        invoices: Array<{ id: string; invoiceNumber: string; totalInr: string | number; status: string; issuedAt: string }>;
      }>('/billing/subscription'),
  });

  const checkoutMut = useMutation({
    mutationFn: (tier: string) =>
      apiFetch<{ order: { orderId: string; isMock: boolean } }>('/billing/checkout', {
        method: 'POST',
        body: JSON.stringify({ tier, billingCycle: 'MONTHLY' }),
      }),
    onSuccess: (res) => {
      toast.success(
        res.order.isMock
          ? `Sandbox order ${res.order.orderId} created (configure RAZORPAY_KEY_ID for live Razorpay checkout).`
          : `Razorpay order ${res.order.orderId} initialized.`,
      );
      qc.invalidateQueries({ queryKey: ['current-subscription'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const cancelMut = useMutation({
    mutationFn: () => apiFetch('/billing/subscription/cancel', { method: 'POST' }),
    onSuccess: () => {
      toast.success('Subscription scheduled for cancellation at period end');
      qc.invalidateQueries({ queryKey: ['current-subscription'] });
    },
  });

  return (
    <AppShell title="Subscription & Billing">
      <div className="space-y-6">
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Current Organization Plan</h2>
            <p className="text-xs text-slate-500">
              {current?.subscription
                ? `${current.subscription.plan.name} (${current.subscription.status}) · Renews/Ends: ${formatISTDateTime(current.subscription.currentPeriodEnd)}`
                : 'Free Tier Active'}
            </p>
          </div>
          {current?.subscription && !current.subscription.cancelAtPeriodEnd && (
            <Button size="sm" variant="outline" onClick={() => cancelMut.mutate()}>
              Cancel Auto-Renewal
            </Button>
          )}
        </Card>

        <div className="grid gap-4 md:grid-cols-4">
          {(plans ?? [])
            .filter((p) => !p.isCustom)
            .map((p) => (
              <Card key={p.id} className="flex flex-col justify-between">
                <div>
                  <div className="text-sm font-semibold text-[#2563EB]">{p.name}</div>
                  <div className="mt-2 text-2xl font-bold tabular-nums">
                    {Number(p.monthlyPriceInr) === 0 ? 'Free' : `${formatINR(p.monthlyPriceInr)}/mo`}
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{p.description}</p>
                  <ul className="mt-3 space-y-1.5 text-xs">
                    {Object.values(p.features || {}).map((f) => (
                      <li key={f} className="flex items-start gap-1.5">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <Button
                  size="sm"
                  className="mt-4 w-full"
                  variant={current?.subscription?.plan.tier === p.tier ? 'outline' : 'primary'}
                  disabled={current?.subscription?.plan.tier === p.tier}
                  onClick={() => checkoutMut.mutate(p.tier)}
                >
                  {current?.subscription?.plan.tier === p.tier ? 'Current Plan' : `Select ${p.name}`}
                </Button>
              </Card>
            ))}
        </div>

        <Card>
          <h3 className="text-base font-semibold">Invoices</h3>
          <div className="mt-3 space-y-2 text-xs">
            {(current?.invoices ?? []).length === 0 && <p className="text-slate-500">No invoices yet.</p>}
            {(current?.invoices ?? []).map((inv) => (
              <div key={inv.id} className="flex items-center justify-between rounded border border-slate-200 p-2.5 dark:border-slate-800">
                <span>{inv.invoiceNumber} · {formatISTDateTime(inv.issuedAt)}</span>
                <div className="flex items-center gap-2">
                  <span className="font-semibold tabular-nums">{formatINR(inv.totalInr)}</span>
                  <Badge tone="green">{inv.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
