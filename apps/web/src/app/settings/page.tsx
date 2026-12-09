'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Shield, Download, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { AppShell } from '@/components/shell';
import { Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function SettingsPage() {
  const qc = useQueryClient();
  const { user, refreshUser, logout } = useAuth();
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');

  const { data: sessions } = useQuery({
    queryKey: ['auth-sessions'],
    queryFn: () =>
      apiFetch<Array<{ id: string; userAgent?: string; ipAddress?: string; createdAt: string }>>('/auth/sessions'),
  });

  const setup2faMut = useMutation({
    mutationFn: () => apiFetch<{ secret: string; otpauthUrl: string }>('/auth/2fa/setup', { method: 'POST' }),
    onSuccess: (d) => setSetupData(d),
  });

  const enable2faMut = useMutation({
    mutationFn: () =>
      apiFetch('/auth/2fa/enable', { method: 'POST', body: JSON.stringify({ code: totpCode }) }),
    onSuccess: async () => {
      toast.success('Two-factor authentication enabled');
      setSetupData(null);
      setTotpCode('');
      await refreshUser();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const revokeSessionMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/auth/sessions/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Session revoked');
      qc.invalidateQueries({ queryKey: ['auth-sessions'] });
    },
  });

  const exportData = async () => {
    const data = await apiFetch<Record<string, unknown>>('/auth/me/export');
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tenderiq-account-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AppShell title="Account Security & Privacy">
      <div className="space-y-6">
        <Card>
          <h2 className="flex items-center gap-2 text-base font-semibold">
            <Shield className="h-4 w-4 text-[#2563EB]" /> Two-Factor Authentication (TOTP)
          </h2>
          <p className="mt-1 text-xs text-slate-500">
            Status: {user?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
          </p>
          {!user?.twoFactorEnabled && !setupData && (
            <Button size="sm" className="mt-3" onClick={() => setup2faMut.mutate()}>
              Configure Authenticator App
            </Button>
          )}
          {setupData && (
            <div className="mt-3 space-y-3 rounded-lg bg-slate-50 p-3 text-xs dark:bg-slate-900">
              <div>Secret Key: <code className="font-mono font-bold">{setupData.secret}</code></div>
              <div className="break-all text-slate-500">OTPAuth URI: {setupData.otpauthUrl}</div>
              <div className="flex gap-2">
                <input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="Enter 6-digit code"
                  maxLength={6}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950"
                />
                <Button size="sm" onClick={() => enable2faMut.mutate()}>Verify & Enable</Button>
              </div>
            </div>
          )}
        </Card>

        <Card>
          <h2 className="text-base font-semibold">Active Sessions</h2>
          <div className="mt-3 space-y-2 text-xs">
            {(sessions ?? []).map((s) => (
              <div key={s.id} className="flex items-center justify-between rounded border border-slate-200 p-2.5 dark:border-slate-800">
                <div>
                  <div className="font-medium">{s.userAgent || 'API / Browser Session'}</div>
                  <div className="text-slate-500">IP: {s.ipAddress || 'Unknown'}</div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => revokeSessionMut.mutate(s.id)}>
                  Revoke
                </Button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Data Portability & Account Deletion</h2>
            <p className="text-xs text-slate-500">Export your profile and saved tender metadata as JSON.</p>
          </div>
          <div className="flex gap-2">
            <Button size="sm" variant="outline" onClick={exportData}>
              <Download className="h-3.5 w-3.5" /> Export My Data
            </Button>
            <Button
              size="sm"
              variant="danger"
              onClick={async () => {
                if (confirm('Are you sure you want to deactivate and delete your account?')) {
                  await apiFetch('/auth/me', { method: 'DELETE' });
                  await logout();
                }
              }}
            >
              <Trash2 className="h-3.5 w-3.5" /> Delete Account
            </Button>
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
