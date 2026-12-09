'use client';

import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { INDIAN_STATES, TENDER_CATEGORIES } from '@tenderiq/config';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { AppShell } from '@/components/shell';
import { Button, Card, ProvenanceBadge } from '@/components/ui';
import { toast } from 'sonner';

export default function OnboardingPage() {
  const { activeOrgId } = useAuth();
  const qc = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ['business-profile', activeOrgId],
    enabled: Boolean(activeOrgId),
    queryFn: () => apiFetch<Record<string, unknown> | null>('/organizations/current/profile'),
  });

  const [form, setForm] = useState({
    businessName: '',
    businessType: 'Private Limited Company (MSME)',
    industry: 'Information Technology',
    registeredLocation: '',
    yearEstablished: '',
    annualTurnoverInr: '',
    employeeCount: '',
    yearsOfExperience: '',
    servicesOffered: '',
    preferredCategories: [] as string[],
    preferredStates: [] as string[],
    gstNumber: '',
    panNumber: '',
    udyamNumber: '',
    technicalCapabilities: '',
    isMarketplaceListed: false,
  });

  useEffect(() => {
    if (profile) {
      const financials = (profile.financials as Array<{ annualTurnoverInr: number }>) || [];
      const regs = (profile.registrations as Array<{ registrationType: string; registrationNumber: string }>) || [];
      setForm({
        businessName: String(profile.businessName || ''),
        businessType: String(profile.businessType || 'Private Limited Company (MSME)'),
        industry: String(profile.industry || ''),
        registeredLocation: String(profile.registeredLocation || ''),
        yearEstablished: profile.yearEstablished ? String(profile.yearEstablished) : '',
        annualTurnoverInr: financials[0] ? String(financials[0].annualTurnoverInr) : '',
        employeeCount: profile.employeeCount ? String(profile.employeeCount) : '',
        yearsOfExperience: profile.yearsOfExperience ? String(profile.yearsOfExperience) : '',
        servicesOffered: ((profile.servicesOffered as string[]) || []).join(', '),
        preferredCategories: (profile.preferredCategories as string[]) || [],
        preferredStates: (profile.preferredStates as string[]) || [],
        gstNumber: regs.find((r) => r.registrationType === 'GST')?.registrationNumber || '',
        panNumber: regs.find((r) => r.registrationType === 'PAN')?.registrationNumber || '',
        udyamNumber: regs.find((r) => r.registrationType === 'UDYAM')?.registrationNumber || '',
        technicalCapabilities: String(profile.technicalCapabilities || ''),
        isMarketplaceListed: Boolean(profile.isMarketplaceListed),
      });
    }
  }, [profile]);

  const saveMut = useMutation({
    mutationFn: () =>
      apiFetch('/organizations/current/profile', {
        method: 'POST',
        body: JSON.stringify({
          businessName: form.businessName,
          businessType: form.businessType,
          industry: form.industry,
          registeredLocation: form.registeredLocation,
          yearEstablished: form.yearEstablished ? Number(form.yearEstablished) : undefined,
          annualTurnoverInr: form.annualTurnoverInr ? Number(form.annualTurnoverInr) : undefined,
          employeeCount: form.employeeCount ? Number(form.employeeCount) : undefined,
          yearsOfExperience: form.yearsOfExperience ? Number(form.yearsOfExperience) : undefined,
          servicesOffered: form.servicesOffered.split(',').map((s) => s.trim()).filter(Boolean),
          preferredCategories: form.preferredCategories,
          preferredStates: form.preferredStates,
          gstNumber: form.gstNumber || undefined,
          panNumber: form.panNumber || undefined,
          udyamNumber: form.udyamNumber || undefined,
          technicalCapabilities: form.technicalCapabilities || undefined,
          isMarketplaceListed: form.isMarketplaceListed,
        }),
      }),
    onSuccess: () => {
      toast.success('Business profile saved');
      qc.invalidateQueries({ queryKey: ['business-profile'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const [certName, setCertName] = useState('');
  const addCertMut = useMutation({
    mutationFn: () =>
      apiFetch('/organizations/current/certifications', {
        method: 'POST',
        body: JSON.stringify({ name: certName }),
      }),
    onSuccess: () => {
      setCertName('');
      toast.success('Certification added');
      qc.invalidateQueries({ queryKey: ['business-profile'] });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const toggleItem = (list: string[], value: string) =>
    list.includes(value) ? list.filter((x) => x !== value) : [...list, value];

  return (
    <AppShell title="Business Onboarding & Profile">
      <div className="space-y-6">
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-lg font-semibold">Organization & Compliance Profile</h2>
              <p className="text-xs text-slate-500">
                Used for explainable eligibility checks and grounded proposal drafts. Sensitive IDs are optional until needed.
              </p>
            </div>
            <ProvenanceBadge
              kind={profile?.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'SELF_DECLARED'}
            />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              saveMut.mutate();
            }}
            className="mt-6 grid gap-4 md:grid-cols-2"
          >
            <div>
              <label className="block text-xs font-medium">Business Legal Name *</label>
              <input
                required
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Business Type *</label>
              <select
                value={form.businessType}
                onChange={(e) => setForm({ ...form, businessType: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              >
                <option>Private Limited Company (MSME)</option>
                <option>Proprietorship / Startup</option>
                <option>Partnership / LLP</option>
                <option>Public Limited / Enterprise</option>
                <option>Consulting Firm</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium">Primary Industry *</label>
              <input
                required
                value={form.industry}
                onChange={(e) => setForm({ ...form, industry: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Registered Location (City, State) *</label>
              <input
                required
                value={form.registeredLocation}
                onChange={(e) => setForm({ ...form, registeredLocation: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Annual Turnover (INR, Optional)</label>
              <input
                type="number"
                value={form.annualTurnoverInr}
                onChange={(e) => setForm({ ...form, annualTurnoverInr: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">Years of Experience (Optional)</label>
              <input
                type="number"
                value={form.yearsOfExperience}
                onChange={(e) => setForm({ ...form, yearsOfExperience: e.target.value })}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">GSTIN (Optional)</label>
              <input
                value={form.gstNumber}
                onChange={(e) => setForm({ ...form, gstNumber: e.target.value.toUpperCase() })}
                placeholder="29ABCDE1234F1Z5"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div>
              <label className="block text-xs font-medium">PAN (Optional)</label>
              <input
                value={form.panNumber}
                onChange={(e) => setForm({ ...form, panNumber: e.target.value.toUpperCase() })}
                placeholder="ABCDE1234F"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium">Services Offered (comma-separated)</label>
              <input
                value={form.servicesOffered}
                onChange={(e) => setForm({ ...form, servicesOffered: e.target.value })}
                placeholder="Cloud Migration, Cybersecurity Audit, Solar EPC"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium">Preferred Tender Categories</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {TENDER_CATEGORIES.slice(0, 14).map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, preferredCategories: toggleItem(form.preferredCategories, c.slug) })
                    }
                    className={`rounded-full px-3 py-1 text-xs border ${
                      form.preferredCategories.includes(c.slug)
                        ? 'border-[#2563EB] bg-blue-50 text-[#2563EB] dark:bg-blue-950'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {c.name}
                  </button>
                ))}
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="block text-xs font-medium">Preferred Operating States</label>
              <div className="mt-2 flex flex-wrap gap-2">
                {INDIAN_STATES.slice(0, 15).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() =>
                      setForm({ ...form, preferredStates: toggleItem(form.preferredStates, s) })
                    }
                    className={`rounded-full px-3 py-1 text-xs border ${
                      form.preferredStates.includes(s)
                        ? 'border-[#14B8A6] bg-teal-50 text-teal-800 dark:bg-teal-950 dark:text-teal-300'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
            <div className="md:col-span-2">
              <label className="inline-flex items-center gap-2 text-xs">
                <input
                  type="checkbox"
                  checked={form.isMarketplaceListed}
                  onChange={(e) => setForm({ ...form, isMarketplaceListed: e.target.checked })}
                />
                List organization publicly in TenderIQ Business Marketplace for subcontracting/JV inquiries
              </label>
            </div>
            <div className="md:col-span-2">
              <Button type="submit" disabled={saveMut.isPending}>
                {saveMut.isPending ? 'Saving...' : 'Save Business Profile'}
              </Button>
            </div>
          </form>
        </Card>

        {profile && (
          <Card>
            <h3 className="text-base font-semibold">Certifications</h3>
            <div className="mt-3 flex gap-2">
              <input
                value={certName}
                onChange={(e) => setCertName(e.target.value)}
                placeholder="e.g. ISO 9001:2015, ISO/IEC 27001"
                className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
              />
              <Button size="sm" onClick={() => addCertMut.mutate()} disabled={!certName.trim()}>
                Add Certification
              </Button>
            </div>
            <ul className="mt-4 space-y-2 text-xs">
              {((profile.certifications as Array<{ id: string; name: string; verificationStatus: string }>) || []).map((c) => (
                <li key={c.id} className="flex items-center justify-between rounded border border-slate-200 p-2.5 dark:border-slate-800">
                  <span className="font-medium">{c.name}</span>
                  <ProvenanceBadge kind={c.verificationStatus === 'VERIFIED' ? 'VERIFIED' : 'SELF_DECLARED'} />
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>
    </AppShell>
  );
}
