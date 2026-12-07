'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Send, Sparkles, ThumbsUp, ThumbsDown, Trash2 } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Button, Card, ProvenanceBadge } from '@/components/ui';
import { toast } from 'sonner';

interface Citation {
  source: string;
  page?: number;
  section?: string;
  excerpt: string;
}

export default function AssistantPage() {
  const qc = useQueryClient();
  const [selectedTenderId, setSelectedTenderId] = useState('');
  const [activeConvId, setActiveConvId] = useState<string | undefined>(undefined);
  const [question, setQuestion] = useState('');

  const { data: tenders } = useQuery({
    queryKey: ['assistant-tenders'],
    queryFn: () =>
      apiFetch<{ items: Array<{ id: string; referenceNumber: string; title: string }> }>('/tenders?limit=25', {
        skipAuth: true,
      }),
  });

  const { data: conversations } = useQuery({
    queryKey: ['ai-conversations'],
    queryFn: () =>
      apiFetch<Array<{ id: string; title: string; tender?: { referenceNumber: string } | null }>>('/ai/conversations'),
  });

  const { data: activeConv } = useQuery({
    queryKey: ['ai-conversation', activeConvId],
    enabled: Boolean(activeConvId),
    queryFn: () =>
      apiFetch<{
        id: string;
        title: string;
        messages: Array<{ id: string; role: string; content: string; citations: Citation[] }>;
      }>(`/ai/conversations/${activeConvId}`),
  });

  const askMut = useMutation({
    mutationFn: () =>
      apiFetch<{ conversationId: string }>('/ai/assistant/query', {
        method: 'POST',
        body: JSON.stringify({
          conversationId: activeConvId,
          tenderId: selectedTenderId || undefined,
          question,
        }),
      }),
    onSuccess: (res) => {
      setQuestion('');
      setActiveConvId(res.conversationId);
      qc.invalidateQueries({ queryKey: ['ai-conversations'] });
      qc.invalidateQueries({ queryKey: ['ai-conversation', res.conversationId] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteConvMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/ai/conversations/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      setActiveConvId(undefined);
      qc.invalidateQueries({ queryKey: ['ai-conversations'] });
    },
  });

  const feedbackMut = useMutation({
    mutationFn: ({ id, feedback }: { id: string; feedback: 1 | -1 }) =>
      apiFetch(`/ai/messages/${id}/feedback`, { method: 'POST', body: JSON.stringify({ feedback }) }),
    onSuccess: () => toast.success('Feedback recorded'),
  });

  return (
    <AppShell title="AI Tender Assistant (RAG)">
      <div className="grid gap-6 lg:grid-cols-4">
        <Card className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold">Conversations</h2>
            <Button size="sm" variant="outline" onClick={() => setActiveConvId(undefined)}>
              New Chat
            </Button>
          </div>
          <div className="space-y-1.5">
            {(conversations ?? []).map((c) => (
              <div
                key={c.id}
                className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-xs ${
                  activeConvId === c.id ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/50' : 'hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <button type="button" className="flex-1 truncate text-left" onClick={() => setActiveConvId(c.id)}>
                  {c.title}
                </button>
                <button type="button" onClick={() => deleteConvMut.mutate(c.id)} aria-label="Delete conversation">
                  <Trash2 className="h-3.5 w-3.5 text-slate-400 hover:text-red-500" />
                </button>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col justify-between lg:col-span-3">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#14B8A6]" />
                <span className="text-sm font-semibold">Document-Grounded Procurement Q&A</span>
                <ProvenanceBadge kind="AI" />
              </div>
              <select
                value={selectedTenderId}
                onChange={(e) => setSelectedTenderId(e.target.value)}
                className="max-w-xs rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs dark:border-slate-700 dark:bg-slate-900"
              >
                <option value="">Select tender context...</option>
                {(tenders?.items ?? []).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.referenceNumber} — {t.title.slice(0, 45)}
                  </option>
                ))}
              </select>
            </div>

            <div className="my-4 max-h-[420px] space-y-4 overflow-y-auto pr-1">
              {!activeConv && (
                <div className="rounded-lg bg-slate-50 p-4 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
                  Select a tender above and ask questions like:
                  <ul className="mt-2 list-disc pl-4 space-y-1">
                    <li>What is the EMD requirement and tender fee?</li>
                    <li>What are the mandatory financial & certification eligibility clauses?</li>
                    <li>What changed in the latest corrigendum?</li>
                  </ul>
                </div>
              )}

              {(activeConv?.messages ?? []).map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3.5 text-sm ${
                    m.role === 'user'
                      ? 'ml-8 bg-[#2563EB] text-white'
                      : 'mr-8 border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-900'
                  }`}
                >
                  <div className="whitespace-pre-line">{m.content}</div>
                  {m.role === 'assistant' && m.citations?.length > 0 && (
                    <div className="mt-3 space-y-1.5 border-t border-slate-200 pt-2 text-xs dark:border-slate-800">
                      <div className="font-semibold text-slate-500">Retrieved Citations:</div>
                      {m.citations.map((cit, i) => (
                        <div key={i} className="rounded bg-white p-2 dark:bg-slate-950">
                          <span className="font-medium text-[#14B8A6]">
                            [{i + 1}] {cit.source} (p.{cit.page || 1})
                          </span>
                          <p className="mt-0.5 text-slate-600 dark:text-slate-400">{cit.excerpt}</p>
                        </div>
                      ))}
                      <div className="flex gap-2 pt-1">
                        <button type="button" onClick={() => feedbackMut.mutate({ id: m.id, feedback: 1 })}>
                          <ThumbsUp className="h-3.5 w-3.5 text-slate-400 hover:text-green-600" />
                        </button>
                        <button type="button" onClick={() => feedbackMut.mutate({ id: m.id, feedback: -1 })}>
                          <ThumbsDown className="h-3.5 w-3.5 text-slate-400 hover:text-red-600" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (question.trim()) askMut.mutate();
            }}
            className="flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800"
          >
            <input
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask about scope, EMD, mandatory documents, or eligibility..."
              className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
            />
            <Button type="submit" disabled={askMut.isPending}>
              <Send className="h-4 w-4" /> Ask
            </Button>
          </form>
        </Card>
      </div>
    </AppShell>
  );
}
