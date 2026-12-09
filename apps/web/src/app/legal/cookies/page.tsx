'use client';

import React, { useState } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function CookiesPage() {
  const [analytics, setAnalytics] = useState(false);

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-12 sm:px-6">
        <Card className="space-y-4 text-sm">
          <h1 className="text-2xl font-bold">Cookie Preferences</h1>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked disabled />
            <span>Strictly Necessary Security & Session Cookies (Required)</span>
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
            <span>Optional Product Telemetry Cookies</span>
          </label>
          <Button
            size="sm"
            onClick={() => {
              localStorage.setItem('tiq_cookie_analytics', String(analytics));
              toast.success('Cookie preferences saved');
            }}
          >
            Save Preferences
          </Button>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
