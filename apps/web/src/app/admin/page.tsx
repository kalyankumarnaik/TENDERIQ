'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function AdminPage() {
  const qc = useQueryClient();

  const { data: overview, error } = useQuery({
    queryKey: ['admin-overview'],
    queryFn: () =>
      apiFetch<{
        counts: { users: number; organizations: number; tenders: number; activeBids: number; openTickets: number };
        aiUsage: { requests: number; inputTokens: number; outputTokens: number };
        recentSyncLogs: Array<{ id: string; status: string; recordsCreated: number; source: { name: string } }>;
      }>('/admin/overview'),
  });

  const { data: flags } = useQuery({
    queryKey: ['admin-flags'],
    enabled: Boolean(overview),
    queryFn: () => apiFetch<Array<{ key: string; description?: string; isEnabled: boolean }>>('/admin/feature-flags'),
  });

  const { data: auditLogs } = useQuery({
    queryKey: ['admin-audit-logs'],
    enabled: Boolean(overview),
    queryFn: () =>
      apiFetch<Array<{ id: string; action: string; resourceType: string; createdAt: string; actor?: { email: string } | null }>>(
        '/admin/audit-logs',
      ),
  });

  const flagMut = useMutation({
    mutationFn: ({ key, isEnabled }: { key: string; isEnabled: boolean }) =>
      apiFetch(`/admin/feature-flags/${key}`, { method: 'POST', body: JSON.stringify({ isEnabled }) }),
    onSuccess: () => {
      toast.success('Feature flag updated');
      qc.invalidateQueries({ queryKey: ['admin-flags'] });
    },
  });

  return (
    <AppShell title="Platform Administration Console">
      {error && (
        <Card className="border-red-300 text-sm text-red-600">
          Administrator privileges required ({(error as Error).message}).
        </Card>
      )}

      {overview && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-5">
            <Card><div className="text-xs text-slate-500">Users</div><div className="mt-1 text-2xl font-bold">{overview.counts.users}</div></Card>
            <Card><div className="text-xs text-slate-500">Organizations</div><div className="mt-1 text-2xl font-bold">{overview.counts.organizations}</div></Card>
            <Card><div className="text-xs text-slate-500">Tenders</div><div className="mt-1 text-2xl font-bold">{overview.counts.tenders}</div></Card>
            <Card><div className="text-xs text-slate-500">Bid Workspaces</div><div className="mt-1 text-2xl font-bold">{overview.counts.activeBids}</div></Card>
            <Card><div className="text-xs text-slate-500">AI Requests</div><div className="mt-1 text-2xl font-bold">{overview.aiUsage.requests}</div></Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <h2 className="text-base font-semibold">Feature Flags</h2>
              <div className="mt-3 space-y-2 text-xs">
                {(flags ?? []).map((f) => (
                  <div key={f.key} className="flex items-center justify-between rounded border border-slate-200 p-2.5 dark:border-slate-800">
                    <div>
                      <div className="font-mono font-semibold">{f.key}</div>
                      <div className="text-slate-500">{f.description}</div>
                    </div>
                    <Button
                      size="sm"
                      variant={f.isEnabled ? 'primary' : 'outline'}
                      onClick={() => flagMut.mutate({ key: f.key, isEnabled: !f.isEnabled })}
                    >
                      {f.isEnabled ? 'Enabled' : 'Disabled'}
                    </Button>
                  </div>
                ))}
              </div>
            </Card>

            <Card>
              <h2 className="text-base font-semibold">Recent Ingestion Sync Logs</h2>
              <div className="mt-3 space-y-2 text-xs">
                {overview.recentSyncLogs.map((l) => (
                  <div key={l.id} className="flex items-center justify-between rounded border border-slate-200 p-2.5 dark:border-slate-800">
                    <span>{l.source.name}</span>
                    <div className="flex items-center gap-2">
                      <span>+{l.recordsCreated} created</span>
                      <Badge tone={l.status === 'COMPLETED' ? 'green' : 'amber'}>{l.status}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card>
            <h2 className="text-base font-semibold">Protected Security Audit Logs</h2>
            <div className="mt-3 space-y-1.5 text-xs">
              {(auditLogs ?? []).slice(0, 20).map((a) => (
                <div key={a.id} className="flex flex-wrap justify-between border-b border-slate-100 py-1.5 dark:border-slate-800">
                  <span><strong>{a.action}</strong> ({a.resourceType}) — {a.actor?.email || 'system'}</span>
                  <span className="text-slate-500 tabular-nums">{formatISTDateTime(a.createdAt)}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </AppShell>
  );
}
