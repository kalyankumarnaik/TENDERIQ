'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { KeyRound, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function DeveloperPage() {
  const qc = useQueryClient();
  const [keyName, setKeyName] = useState('');
  const [createdKey, setCreatedKey] = useState<string | null>(null);

  const { data: keys } = useQuery({
    queryKey: ['dev-api-keys'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          name: string;
          keyPrefix: string;
          scopes: string[];
          revokedAt?: string | null;
        }>
      >('/developer/api-keys'),
  });

  const { data: usage } = useQuery({
    queryKey: ['dev-usage'],
    queryFn: () =>
      apiFetch<{
        apiCalls: number;
        aiRequests: number;
        aiInputTokens: number;
        aiOutputTokens: number;
      }>('/developer/usage'),
  });

  const createKeyMut = useMutation({
    mutationFn: () =>
      apiFetch<{ rawKey: string }>('/developer/api-keys', {
        method: 'POST',
        body: JSON.stringify({ name: keyName, scopes: ['tenders:read', 'bids:read', 'analytics:read'] }),
      }),
    onSuccess: (res) => {
      setCreatedKey(res.rawKey);
      setKeyName('');
      toast.success('Scoped API key generated');
      qc.invalidateQueries({ queryKey: ['dev-api-keys'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revokeMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/developer/api-keys/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('API key revoked');
      qc.invalidateQueries({ queryKey: ['dev-api-keys'] });
    },
  });

  return (
    <AppShell title="Developer API & Usage Telemetry">
      <div className="space-y-6">
        {usage && (
          <div className="grid gap-4 sm:grid-cols-4">
            <Card><div className="text-xs text-slate-500">API Calls</div><div className="mt-1 text-2xl font-bold tabular-nums">{usage.apiCalls}</div></Card>
            <Card><div className="text-xs text-slate-500">AI Requests</div><div className="mt-1 text-2xl font-bold tabular-nums">{usage.aiRequests}</div></Card>
            <Card><div className="text-xs text-slate-500">AI Input Tokens</div><div className="mt-1 text-2xl font-bold tabular-nums">{usage.aiInputTokens}</div></Card>
            <Card><div className="text-xs text-slate-500">AI Output Tokens</div><div className="mt-1 text-2xl font-bold tabular-nums">{usage.aiOutputTokens}</div></Card>
          </div>
        )}

        <Card>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <KeyRound className="h-4 w-4 text-[#2563EB]" /> Scoped API Keys
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Swagger OpenAPI docs available at <code>/api/docs</code> on the API server.
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (keyName.trim()) createKeyMut.mutate();
            }}
            className="mt-4 flex gap-2"
          >
            <input
              required
              placeholder="Key name (e.g. ERP Integration)"
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <Button size="sm" type="submit">Generate Key</Button>
          </form>

          {createdKey && (
            <div className="mt-3 rounded-lg border border-green-300 bg-green-50 p-3 text-xs dark:border-green-900 dark:bg-green-950/30">
              <div className="font-semibold">Copy your new API key now (shown only once):</div>
              <code className="mt-1 block break-all font-mono">{createdKey}</code>
            </div>
          )}

          <div className="mt-4 space-y-2 text-xs">
            {(keys ?? []).map((k) => (
              <div key={k.id} className="flex items-center justify-between rounded border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <div className="font-semibold">{k.name} (<code>{k.keyPrefix}...</code>)</div>
                  <div className="text-slate-500">Scopes: {k.scopes.join(', ')}</div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={k.revokedAt ? 'red' : 'green'}>{k.revokedAt ? 'Revoked' : 'Active'}</Badge>
                  {!k.revokedAt && (
                    <Button size="sm" variant="ghost" onClick={() => revokeMut.mutate(k.id)}>
                      <Trash2 className="h-3.5 w-3.5 text-red-500" />
                    </Button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
