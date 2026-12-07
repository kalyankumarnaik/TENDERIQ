'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { apiFetch, setStoredTokens } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card } from '@/components/ui';
import { toast } from 'sonner';

export default function RegisterPage() {
  const router = useRouter();
  const { refreshUser } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [organizationName, setOrganizationName] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        accessToken: string;
        refreshToken: string;
        user: { organizationId?: string | null };
      }>('/auth/register', {
        method: 'POST',
        skipAuth: true,
        body: JSON.stringify({
          fullName,
          email,
          phone: phone || undefined,
          organizationName: organizationName || undefined,
          password,
        }),
      });
      setStoredTokens(res.accessToken, res.refreshToken);
      if (res.user?.organizationId) {
        localStorage.setItem('tiq_org_id', res.user.organizationId);
      }
      await refreshUser();
      toast.success('Account created! Complete your business profile.');
      router.push('/onboarding');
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
          <h1 className="text-xl font-bold text-[#0F172A] dark:text-white">Create Your TenderIQ Account</h1>
          <p className="mt-1 text-xs text-slate-500">
            Sensitive financial and statutory IDs remain optional until needed for eligibility checks.
          </p>

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium">Full Name</label>
              <input
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Organization / Business Name</label>
              <input
                required
                value={organizationName}
                onChange={(e) => setOrganizationName(e.target.value)}
                placeholder="e.g. Bharat Tech Engineering Pvt Ltd"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Work Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Phone (Optional)</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">
                Password (8+ chars, upper, lower & number)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Creating Workspace...' : 'Create Account'}
            </Button>
          </form>

          <p className="mt-4 text-center text-xs text-slate-500">
            Already registered?{' '}
            <Link href="/login" className="font-medium text-[#2563EB] hover:underline">
              Sign In
            </Link>
          </p>
        </Card>
      </main>
      <PublicFooter />
    </div>
  );
}
