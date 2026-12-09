'use client';

import React, { useState } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-2xl flex-1 px-4 py-12 sm:px-6">
        <Card>
          <h1 className="text-2xl font-bold">Contact TenderIQ</h1>
          <p className="mt-1 text-xs text-slate-500">
            Reach out for enterprise licensing, authorized procurement source integrations, or support inquiries.
          </p>
          {sent ? (
            <div className="mt-6 rounded-lg bg-green-50 p-4 text-sm text-green-800 dark:bg-green-950/30 dark:text-green-300">
              Thank you. Your inquiry has been recorded.
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
                toast.success('Inquiry submitted');
              }}
              className="mt-6 space-y-4"
            >
              <input required placeholder="Full Name" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
              <input required type="email" placeholder="Work Email" className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
              <textarea required rows={4} placeholder="How can our team assist you?" className="w-full rounded-lg border border-slate-300 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-900" />
              <Button type="submit">Send Message</Button>
            </form>
          )}
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
