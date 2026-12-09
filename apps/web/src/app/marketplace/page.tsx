'use client';

import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ShieldAlert } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Badge, Button, Card, ProvenanceBadge } from '@/components/ui';
import { toast } from 'sonner';

export default function MarketplacePage() {
  const { user, activeOrgId } = useAuth();
  const [q, setQ] = useState('');
  const [partnerType, setPartnerType] = useState('SUBCONTRACTOR');

  const { data: businesses } = useQuery({
    queryKey: ['marketplace-businesses', q],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          organizationId: string;
          businessName: string;
          businessType: string;
          industry: string;
          registeredLocation: string;
          servicesOffered: string[];
          verificationStatus: string;
        }>
      >(`/marketplace/businesses?q=${encodeURIComponent(q)}`, { skipAuth: true }),
  });

  const requestMut = useMutation({
    mutationFn: (receiverOrgId: string) =>
      apiFetch('/marketplace/partnerships', {
        method: 'POST',
        body: JSON.stringify({
          receiverOrgId,
          partnerType,
          message: `Interested in ${partnerType.toLowerCase()} collaboration for upcoming tenders.`,
        }),
      }),
    onSuccess: () => toast.success('Partnership inquiry sent'),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Business & Consortium Marketplace</h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Discover verified suppliers, equipment partners, subcontractors, and JV/consortium collaborators.
            </p>
          </div>
          <div className="flex gap-2">
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search industry or capability..."
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={partnerType}
              onChange={(e) => setPartnerType(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="SUBCONTRACTOR">Subcontractor</option>
              <option value="JV">Joint Venture</option>
              <option value="CONSORTIUM">Consortium</option>
              <option value="MATERIAL_SUPPLIER">Material Supplier</option>
            </select>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
          <ShieldAlert className="h-4 w-4 shrink-0" />
          <span>
            Competition Compliance Notice: Marketplace messaging is strictly isolated from private bid workspaces. Bid rigging, collusive pricing, or sharing confidential competitor bids is prohibited.
          </span>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(businesses ?? []).map((b) => (
            <Card key={b.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="blue">{b.industry}</Badge>
                  <ProvenanceBadge kind={b.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'SELF_DECLARED'} />
                </div>
                <h2 className="mt-3 text-base font-semibold">{b.businessName}</h2>
                <p className="text-xs text-slate-500">{b.businessType} · {b.registeredLocation}</p>
                <div className="mt-3 flex flex-wrap gap-1">
                  {b.servicesOffered.slice(0, 4).map((s) => (
                    <Badge key={s} tone="neutral">{s}</Badge>
                  ))}
                </div>
              </div>
              {user && activeOrgId && activeOrgId !== b.organizationId && (
                <Button size="sm" variant="outline" className="mt-4" onClick={() => requestMut.mutate(b.organizationId)}>
                  Request {partnerType} Inquiry
                </Button>
              )}
            </Card>
          ))}
        </div>
      </main>
      <PublicFooter />
    </div>
  );
}
