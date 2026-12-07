'use client';

import React, { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckSquare, MessageSquare, FileText, Plus, ShieldCheck } from 'lucide-react';
import { BidStageCode } from '@tenderiq/types';
import { formatIndianCompact, formatISTDateTime } from '@tenderiq/utils';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card, EmptyState, ProvenanceBadge } from '@/components/ui';
import { toast } from 'sonner';

const STAGES = Object.values(BidStageCode);

interface WorkspaceItem {
  id: string;
  title: string;
  stageCode: string;
  priority: string;
  officialBidStatus: string;
  estimatedBidAmount?: string | number | null;
  internalDeadline?: string | null;
  tender: {
    id: string;
    referenceNumber: string;
    title: string;
    isDemo: boolean;
  };
}

interface WorkspaceDetail extends WorkspaceItem {
  checklists: Array<{
    id: string;
    title: string;
    items: Array<{
      id: string;
      category: string;
      title: string;
      clauseReference?: string | null;
      status: string;
    }>;
  }>;
  proposals: Array<{
    id: string;
    title: string;
    proposalType: string;
    approvalStatus: string;
    isHumanReviewed: boolean;
    versions: Array<{
      versionNumber: number;
      sections: Array<{ heading: string; body: string }>;
    }>;
  }>;
  tasks: Array<{ id: string; title: string; status: string; priority: string }>;
  comments: Array<{
    id: string;
    body: string;
    createdAt: string;
    author: { email: string; profile?: { fullName: string } | null };
  }>;
}

function WorkspaceContent() {
  const searchParams = useSearchParams();
  const qc = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('id'));
  const [taskTitle, setTaskTitle] = useState('');
  const [commentBody, setCommentBody] = useState('');

  const { data: list } = useQuery({
    queryKey: ['bid-workspaces'],
    queryFn: () => apiFetch<WorkspaceItem[]>('/bids'),
  });

  const activeId = selectedId || list?.[0]?.id || null;

  const { data: detail } = useQuery({
    queryKey: ['bid-workspace-detail', activeId],
    enabled: Boolean(activeId),
    queryFn: () => apiFetch<WorkspaceDetail>(`/bids/${activeId}`),
  });

  const stageMut = useMutation({
    mutationFn: ({ id, stageCode }: { id: string; stageCode: string }) =>
      apiFetch(`/bids/${id}/stage`, { method: 'PATCH', body: JSON.stringify({ stageCode }) }),
    onSuccess: () => {
      toast.success('Workflow stage updated');
      qc.invalidateQueries({ queryKey: ['bid-workspaces'] });
      qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const genChecklistMut = useMutation({
    mutationFn: () => apiFetch(`/bids/${activeId}/checklist/generate`, { method: 'POST' }),
    onSuccess: () => {
      toast.success('Compliance checklist generated from tender clauses');
      qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeId] });
    },
  });

  const toggleComplianceMut = useMutation({
    mutationFn: ({ itemId, status }: { itemId: string; status: string }) =>
      apiFetch(`/bids/compliance-items/${itemId}`, { method: 'PATCH', body: JSON.stringify({ status }) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeId] }),
  });

  const genProposalMut = useMutation({
    mutationFn: () =>
      apiFetch(`/bids/${activeId}/proposals`, {
        method: 'POST',
        body: JSON.stringify({ title: 'Technical & Compliance Proposal Draft', proposalType: 'TECHNICAL' }),
      }),
    onSuccess: () => {
      toast.success('Structured proposal draft created (requires human review)');
      qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeId] });
    },
  });

  const reviewProposalMut = useMutation({
    mutationFn: (proposalId: string) =>
      apiFetch(`/bids/proposals/${proposalId}/review`, {
        method: 'POST',
        body: JSON.stringify({ status: 'APPROVED' }),
      }),
    onSuccess: () => {
      toast.success('Proposal marked human-reviewed & approved');
      qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeId] });
    },
  });

  const addTaskMut = useMutation({
    mutationFn: () =>
      apiFetch(`/bids/${activeId}/tasks`, {
        method: 'POST',
        body: JSON.stringify({ title: taskTitle }),
      }),
    onSuccess: () => {
      setTaskTitle('');
      qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeId] });
    },
  });

  const addCommentMut = useMutation({
    mutationFn: () =>
      apiFetch(`/bids/${activeId}/comments`, {
        method: 'POST',
        body: JSON.stringify({ body: commentBody }),
      }),
    onSuccess: () => {
      setCommentBody('');
      qc.invalidateQueries({ queryKey: ['bid-workspace-detail', activeId] });
    },
  });

  return (
    <AppShell title="Bid Workspace & Kanban">
      {!list || list.length === 0 ? (
        <EmptyState
          title="No active bid workspaces"
          description="Open any tender and click 'Add to Bid Workspace' to track compliance, costing, BOQs, and proposals."
        />
      ) : (
        <div className="space-y-6">
          {/* Kanban Board Strip */}
          <div className="flex gap-3 overflow-x-auto pb-2">
            {list.map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => setSelectedId(w.id)}
                className={`min-w-[260px] rounded-xl border p-4 text-left transition-colors ${
                  activeId === w.id
                    ? 'border-[#2563EB] bg-blue-50/50 dark:bg-blue-950/30'
                    : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-[#0F172A]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <Badge tone="blue">{w.stageCode.replace(/_/g, ' ')}</Badge>
                  {w.tender.isDemo && <ProvenanceBadge kind="DEMO" />}
                </div>
                <div className="mt-2 line-clamp-2 text-sm font-semibold">{w.title}</div>
                <div className="mt-2 text-xs text-slate-500 tabular-nums">
                  {w.tender.referenceNumber} · {formatIndianCompact(w.estimatedBidAmount)}
                </div>
              </button>
            ))}
          </div>

          {detail && (
            <div className="grid gap-6 lg:grid-cols-3">
              {/* Stage Control + Compliance Checklist */}
              <div className="space-y-6 lg:col-span-2">
                <Card>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h2 className="text-lg font-semibold">{detail.title}</h2>
                      <p className="text-xs text-slate-500">
                        Official Status: {detail.officialBidStatus} (Manually tracked) · Deadline:{' '}
                        {formatISTDateTime(detail.internalDeadline)}
                      </p>
                    </div>
                    <select
                      value={detail.stageCode}
                      onChange={(e) => stageMut.mutate({ id: detail.id, stageCode: e.target.value })}
                      aria-label="Workflow stage"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium dark:border-slate-700 dark:bg-slate-900"
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>{s.replace(/_/g, ' ')}</option>
                      ))}
                    </select>
                  </div>
                </Card>

                {/* Compliance Checklist */}
                <Card>
                  <div className="flex items-center justify-between">
                    <h3 className="flex items-center gap-2 text-base font-semibold">
                      <CheckSquare className="h-4 w-4 text-[#2563EB]" /> Clause-Linked Compliance Checklist
                    </h3>
                    <Button size="sm" variant="outline" onClick={() => genChecklistMut.mutate()}>
                      Generate Checklist
                    </Button>
                  </div>
                  <div className="mt-4 space-y-2">
                    {(detail.checklists[0]?.items ?? []).map((item) => (
                      <div key={item.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 p-3 text-xs dark:border-slate-800">
                        <div>
                          <div className="font-medium">{item.title}</div>
                          <div className="text-slate-500">
                            [{item.category}] {item.clauseReference || 'General Requirement'}
                          </div>
                        </div>
                        <select
                          value={item.status}
                          onChange={(e) =>
                            toggleComplianceMut.mutate({ itemId: item.id, status: e.target.value })
                          }
                          className="rounded border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="PENDING">PENDING</option>
                          <option value="IN_PROGRESS">IN PROGRESS</option>
                          <option value="COMPLETED">COMPLETED</option>
                          <option value="REOPENED">REOPENED</option>
                        </select>
                      </div>
                    ))}
                  </div>
                </Card>

                {/* AI Proposal Builder */}
                <Card>
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="flex items-center gap-2 text-base font-semibold">
                        <FileText className="h-4 w-4 text-[#14B8A6]" /> Proposal Builder
                      </h3>
                      <p className="text-xs text-slate-500">
                        Drafted exclusively from stored company profile & tender metadata. Human review required.
                      </p>
                    </div>
                    <Button size="sm" onClick={() => genProposalMut.mutate()}>
                      Draft Proposal
                    </Button>
                  </div>

                  <div className="mt-4 space-y-4">
                    {detail.proposals.map((prop) => (
                      <div key={prop.id} className="rounded-lg border border-slate-200 p-4 dark:border-slate-800">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-semibold text-sm">{prop.title}</div>
                          <div className="flex items-center gap-2">
                            <Badge tone={prop.isHumanReviewed ? 'green' : 'amber'}>
                              {prop.isHumanReviewed ? 'Human Reviewed & Approved' : 'Needs Human Review'}
                            </Badge>
                            {!prop.isHumanReviewed && (
                              <Button size="sm" variant="outline" onClick={() => reviewProposalMut.mutate(prop.id)}>
                                <ShieldCheck className="h-3.5 w-3.5" /> Approve Review
                              </Button>
                            )}
                          </div>
                        </div>
                        {prop.versions[0]?.sections?.map((sec) => (
                          <div key={sec.heading} className="mt-3 rounded bg-slate-50 p-3 text-xs dark:bg-slate-900">
                            <div className="font-semibold">{sec.heading}</div>
                            <p className="mt-1 whitespace-pre-line text-slate-600 dark:text-slate-300">{sec.body}</p>
                          </div>
                        ))}
                      </div>
                    ))}
                  </div>
                </Card>
              </div>

              {/* Tasks & Team Comments */}
              <div className="space-y-6">
                <Card>
                  <h3 className="text-base font-semibold">Bid Tasks</h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (taskTitle.trim()) addTaskMut.mutate();
                    }}
                    className="mt-3 flex gap-2"
                  >
                    <input
                      value={taskTitle}
                      onChange={(e) => setTaskTitle(e.target.value)}
                      placeholder="New task..."
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <Button size="sm" type="submit"><Plus className="h-3.5 w-3.5" /></Button>
                  </form>
                  <ul className="mt-3 space-y-2 text-xs">
                    {detail.tasks.map((t) => (
                      <li key={t.id} className="flex items-center justify-between rounded border border-slate-200 p-2 dark:border-slate-800">
                        <span>{t.title}</span>
                        <Badge tone="neutral">{t.status}</Badge>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card>
                  <h3 className="flex items-center gap-2 text-base font-semibold">
                    <MessageSquare className="h-4 w-4 text-[#2563EB]" /> Team Notes
                  </h3>
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (commentBody.trim()) addCommentMut.mutate();
                    }}
                    className="mt-3 space-y-2"
                  >
                    <textarea
                      rows={2}
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder="Add internal review comment..."
                      className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs dark:border-slate-700 dark:bg-slate-900"
                    />
                    <Button size="sm" type="submit">Post Note</Button>
                  </form>
                  <div className="mt-3 space-y-2 text-xs">
                    {detail.comments.map((c) => (
                      <div key={c.id} className="rounded bg-slate-50 p-2.5 dark:bg-slate-900">
                        <div className="font-semibold">{c.author.profile?.fullName || c.author.email}</div>
                        <div className="mt-0.5 text-slate-600 dark:text-slate-300">{c.body}</div>
                      </div>
                    ))}
                  </div>
                </Card>
              </div>
            </div>
          )}
        </div>
      )}
    </AppShell>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={<div className="p-8 text-sm">Loading bid workspace...</div>}>
      <WorkspaceContent />
    </Suspense>
  );
}
