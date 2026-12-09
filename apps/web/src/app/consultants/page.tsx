'use client';

import React, { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { formatINR } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card, ProvenanceBadge } from '@/components/ui';
import { toast } from 'sonner';

export default function ConsultantsPage() {
  const { user } = useAuth();
  const [serviceType, setServiceType] = useState('NIT & Eligibility Review');

  const { data: consultants } = useQuery({
    queryKey: ['consultants'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          headline: string;
          bio: string;
          specializations: string[];
          yearsExperience: number;
          hourlyRateInr: string | number;
          verificationStatus: string;
          user: { profile?: { fullName: string } | null };
        }>
      >('/ecosystem/consultants', { skipAuth: true }),
  });

  const bookMut = useMutation({
    mutationFn: (consultantId: string) =>
      apiFetch(`/ecosystem/consultants/${consultantId}/book`, {
        method: 'POST',
        body: JSON.stringify({
          serviceType,
          scheduledAt: new Date(Date.now() + 2 * 86400000).toISOString(),
          durationMinutes: 60,
        }),
      }),
    onSuccess: () => toast.success('Consultation session booked'),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <AppShell title="Tender Consultant Marketplace">
      <div className="space-y-6">
        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Independent Procurement & Bid Advisors</h2>
            <p className="text-xs text-slate-500">
              Only platform-reviewed advisors display a Verified badge. Review terms and cancellation policies prior to booking.
            </p>
          </div>
          <select
            value={serviceType}
            onChange={(e) => setServiceType(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs dark:border-slate-700 dark:bg-slate-900"
          >
            <option>NIT & Eligibility Review</option>
            <option>Technical Proposal Review</option>
            <option>BOQ & Costing Audit</option>
            <option>Compliance Support</option>
          </select>
        </Card>

        <div className="grid gap-4 md:grid-cols-2">
          {(consultants ?? []).map((c) => (
            <Card key={c.id} className="flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{c.user.profile?.fullName || 'Consultant'}</span>
                  <ProvenanceBadge kind={c.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'SELF_DECLARED'} />
                </div>
                <p className="mt-1 text-sm font-medium text-[#2563EB]">{c.headline}</p>
                <p className="mt-2 text-xs text-slate-600 dark:text-slate-400">{c.bio}</p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {c.specializations.map((sp) => (
                    <Badge key={sp} tone="neutral">{sp}</Badge>
                  ))}
                </div>
              </div>
              <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800">
                <div className="text-sm font-bold tabular-nums">{formatINR(c.hourlyRateInr)} / hr</div>
                {user && (
                  <Button size="sm" onClick={() => bookMut.mutate(c.id)}>Book 60-min Session</Button>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
