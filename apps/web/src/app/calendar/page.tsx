'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar as CalendarIcon, Download } from 'lucide-react';
import { formatISTDateTime } from '@tenderiq/utils';
import { apiFetch, API_BASE } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function CalendarPage() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState('INTERNAL_REVIEW');
  const [startsAt, setStartsAt] = useState('');

  const { data } = useQuery({
    queryKey: ['calendar-events'],
    queryFn: () =>
      apiFetch<{
        events: Array<{ id: string; title: string; eventType: string; startsAt: string; timezone: string }>;
        workspaceDeadlines: Array<{ id: string; title: string; eventType: string; startsAt: string; timezone: string }>;
        certificateExpiries: Array<{ id: string; title: string; eventType: string; startsAt: string; timezone: string }>;
      }>('/calendar'),
  });

  const createMut = useMutation({
    mutationFn: () =>
      apiFetch('/calendar', {
        method: 'POST',
        body: JSON.stringify({ title, eventType, startsAt: new Date(startsAt).toISOString(), timezone: 'Asia/Kolkata' }),
      }),
    onSuccess: () => {
      toast.success('Calendar event added');
      setTitle('');
      qc.invalidateQueries({ queryKey: ['calendar-events'] });
    },
  });

  const allItems = [
    ...(data?.events ?? []),
    ...(data?.workspaceDeadlines ?? []),
    ...(data?.certificateExpiries ?? []),
  ].sort((a, b) => new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime());

  return (
    <AppShell title="Procurement Calendar & Deadlines">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-semibold">
              <CalendarIcon className="h-4 w-4 text-[#2563EB]" /> Schedule Procurement Milestone (IST)
            </h2>
            <a href={`${API_BASE}/calendar/export.ics`} target="_blank" rel="noreferrer">
              <Button size="sm" variant="outline"><Download className="h-3.5 w-3.5" /> Export .ICS</Button>
            </a>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (title && startsAt) createMut.mutate();
            }}
            className="mt-4 grid gap-3 sm:grid-cols-4"
          >
            <input
              required
              placeholder="Milestone / Pre-bid title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm sm:col-span-2 dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={eventType}
              onChange={(e) => setEventType(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              <option value="INTERNAL_REVIEW">Internal Review</option>
              <option value="PRE_BID">Pre-Bid Meeting</option>
              <option value="EMD_DEADLINE">EMD Deadline</option>
              <option value="TENDER_CLOSING">Tender Closing</option>
            </select>
            <input
              type="datetime-local"
              required
              value={startsAt}
              onChange={(e) => setStartsAt(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="sm:col-span-4">
              <Button size="sm" type="submit">Add Calendar Event</Button>
            </div>
          </form>
        </Card>

        <Card>
          <h3 className="text-base font-semibold">Upcoming Schedule</h3>
          <div className="mt-4 space-y-2.5 text-xs">
            {allItems.length === 0 && <p className="text-slate-500">No upcoming deadlines or events.</p>}
            {allItems.map((ev) => (
              <div key={ev.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                <div>
                  <Badge tone={ev.eventType === 'CERT_EXPIRY' ? 'red' : 'blue'}>{ev.eventType}</Badge>
                  <div className="mt-1 text-sm font-medium">{ev.title}</div>
                </div>
                <div className="text-right tabular-nums text-slate-600 dark:text-slate-400">
                  {formatISTDateTime(ev.startsAt)}
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </AppShell>
  );
}
