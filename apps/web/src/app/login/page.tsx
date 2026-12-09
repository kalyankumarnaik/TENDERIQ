'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { apiFetch, setStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function LoginPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [requires2fa, setRequires2fa] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const { data: googleStatus } = useQuery({
    queryKey: ['google-oauth-status'],
    queryFn: () => apiFetch<{ configured: boolean; authorizationUrl: string | null }>('/auth/google/status', { skipAuth: true }),
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        requiresTwoFactor?: boolean;
        accessToken?: string;
        refreshToken?: string;
        user?: { organizationId?: string | null };
      }>('/auth/login', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          email,
          password,
          ...(requires2fa && totpCode ? { totpCode } : {}),
        }),
      });

      if (res.requiresTwoFactor) {
        setRequires2fa(true);
        toast.info('Enter the 6-digit code from your authenticator app.');
        setSubmitting(false);
        return;
      }

      if (res.accessToken) {
        setStoredTokens(res.accessToken, res.refreshToken);
        if (res.user?.organizationId) {
          localStorage.setItem('tiq_org_id', res.user.organizationId);
        }
        await refreshUser();
        toast.success('Signed in to TenderIQ');
        router.push('/dashboard');
      }
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md">
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-white">Sign In to TenderIQ</h1>
          <p className="mt-1 text-xs text-slate-500">
            Access your organization workspace, AI analyzer, and bid pipeline.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Work Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@company.in"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
              />
            </div>

            {requires2fa && (
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  2FA Authenticator Code
                </label>
                <input
                  type="text"
                  maxLength={6}
                  required
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm tracking-widest outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
                />
              </div>
            )}

            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Signing In...' : 'Sign In'}
            </Button>
          </form>

          {googleStatus?.configured && googleStatus.authorizationUrl && (
            <div className="mt-4">
              <a href={googleStatus.authorizationUrl}>
                <Button variant="outline" className="w-full" type="button">
                  Continue with Google
                </Button>
              </a>
            </div>
          )}

          <div className="mt-6 rounded-lg bg-slate-50 p-3 text-xs text-slate-600 dark:bg-slate-900 dark:text-slate-400">
            <div className="font-semibold">Development Demo Credentials (Seeded):</div>
            <div>Bidder Org Admin: <code>bidder@tenderiq.demo</code> / <code>TenderIQ@2026!</code></div>
            <div>Platform Admin: <code>admin@tenderiq.demo</code> / <code>TenderIQ@2026!</code></div>
          </div>

          <p className="mt-4 text-center text-xs text-slate-500">
            New to TenderIQ?{' '}
            <Link href="/register" className="font-medium text-[#2563EB] hover:underline">
              Create a Business Account
            </Link>
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
