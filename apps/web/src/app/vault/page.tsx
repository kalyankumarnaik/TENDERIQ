'use client';

import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Trash2, Upload } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { AppShell } from '@/components/shell';
import { Badge, Button, Card, EmptyState } from '@/components/ui';
import { toast } from 'sonner';

const CATEGORIES = [
  'GST',
  'PAN',
  'UDYAM',
  'INCORPORATION',
  'FINANCIAL',
  'TAX',
  'WORK_COMPLETION',
  'ISO',
  'LICENSE',
  'INSURANCE',
  'AUTH_LETTER',
];

export default function VaultPage() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('GST');
  const [expiryDate, setExpiryDate] = useState('');
  const [file, setFile] = useState<File | null>(null);

  const { data: docs } = useQuery({
    queryKey: ['vault-docs'],
    queryFn: () =>
      apiFetch<
        Array<{
          id: string;
          title: string;
          category: string;
          folder: string;
          expiryDate?: string | null;
          versions: Array<{ fileName: string; fileSizeBytes: number }>;
        }>
      >('/vault'),
  });

  const uploadMut = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error('Select a file first');
      const fd = new FormData();
      fd.append('file', file);
      fd.append('title', title || file.name);
      fd.append('category', category);
      if (expiryDate) fd.append('expiryDate', expiryDate);
      return apiFetch('/vault/upload', { method: 'POST', body: fd });
    },
    onSuccess: () => {
      toast.success('Document encrypted & stored in private vault');
      setTitle('');
      setFile(null);
      qc.invalidateQueries({ queryKey: ['vault-docs'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const deleteMut = useMutation({
    mutationFn: (id: string) => apiFetch(`/vault/${id}`, { method: 'DELETE' }),
    onSuccess: () => {
      toast.success('Document removed');
      qc.invalidateQueries({ queryKey: ['vault-docs'] });
    },
  });

  const openSignedDownload = async (id: string) => {
    try {
      const res = await apiFetch<{ downloadUrl: string }>(`/vault/${id}/signed-url`);
      window.open(res.downloadUrl, '_blank', 'noopener,noreferrer');
    } catch (e) {
      toast.error((e as Error).message);
    }
  };

  return (
    <AppShell title="Secure Document Vault">
      <div className="space-y-6">
        <Card>
          <h2 className="text-base font-semibold">Upload Private Organization Document</h2>
          <p className="mt-1 text-xs text-slate-500">
            Stored in private object storage and served strictly via short-lived signed URLs. Never upload DSC private keys or banking passwords.
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              uploadMut.mutate();
            }}
            className="mt-4 grid gap-3 sm:grid-cols-4"
          >
            <input
              placeholder="Document Title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
            <input
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              aria-label="Expiry date"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
            />
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx,.txt"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="text-xs"
            />
            <div className="sm:col-span-4">
              <Button type="submit" size="sm" disabled={uploadMut.isPending}>
                <Upload className="h-4 w-4" /> {uploadMut.isPending ? 'Uploading...' : 'Upload to Private Vault'}
              </Button>
            </div>
          </form>
        </Card>

        {!docs || docs.length === 0 ? (
          <EmptyState title="Vault is empty" description="Upload your GST, PAN, Udyam, ISO, and completion certificates here." />
        ) : (
          <div className="grid gap-3 md:grid-cols-2">
            {docs.map((d) => (
              <Card key={d.id} className="flex items-center justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <Badge tone="blue">{d.category}</Badge>
                    {d.expiryDate && (
                      <Badge tone="amber">Expires: {d.expiryDate.slice(0, 10)}</Badge>
                    )}
                  </div>
                  <div className="mt-1.5 text-sm font-semibold">{d.title}</div>
                  <div className="text-xs text-slate-500">
                    {d.versions[0]?.fileName} · {Math.round((d.versions[0]?.fileSizeBytes ?? 0) / 1024)} KB
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="outline" onClick={() => openSignedDownload(d.id)}>
                    <Download className="h-3.5 w-3.5" /> Signed URL
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => deleteMut.mutate(d.id)}>
                    <Trash2 className="h-3.5 w-3.5 text-red-500" />
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
