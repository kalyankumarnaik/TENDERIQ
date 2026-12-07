'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';

export default function NotificationsPage() {
  const qc = useQueryClient();

  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: () =>
      apiFetch<Array<{ id: string; category: string; title: string; message: string; isRead: boolean; createdAt: string }>>(
        '/notifications',
      ),
  });

  const markAllMut = useMutation({
    mutationFn: () => apiFetch('/notifications/read-all', { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
  });

  return (
    <AppShell title="Notifications & Alerts">
      <Card>
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold">Inbox</h2>
          <Button size="sm" variant="outline" onClick={() => markAllMut.mutate()}>
            Mark All Read
          </Button>
        </div>
        <div className="mt-4 space-y-2 text-xs">
          {(notifications ?? []).length === 0 && <p className="text-slate-500">No notifications yet.</p>}
          {(notifications ?? []).map((n) => (
            <div key={n.id} className={`rounded-lg border p-3 ${n.isRead ? 'border-slate-200 dark:border-slate-800' : 'border-[#2563EB] bg-blue-50/40 dark:bg-blue-950/20'}`}>
              <div className="flex items-center justify-between">
                <Badge tone="blue">{n.category}</Badge>
                <span className="text-slate-500">{formatISTDateTime(n.createdAt)}</span>
              </div>
              <div className="mt-1 font-semibold text-sm">{n.title}</div>
              <p className="text-slate-600 dark:text-slate-400">{n.message}</p>
            </div>
          ))}
        </div>
      </Card>
    </AppShell>
  );
}
