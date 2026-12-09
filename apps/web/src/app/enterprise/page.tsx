import React from 'react';
import Link from 'next/link';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { Button, Card } from '@/components/ui';

export default function EnterprisePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-12 sm:px-6 space-y-6">
        <h1 className="text-3xl font-bold">Enterprise Procurement Intelligence Solutions</h1>
        <p className="text-sm text-slate-600 dark:text-slate-300">
          Designed for multi-branch EPC contractors, healthcare suppliers, and system integrators requiring custom AI quotas, private VPC/on-prem deployments, ERP API integrations, and multi-department approval workflows.
        </p>
        <div className="grid gap-4 md:grid-cols-3">
          <Card><h2 className="font-semibold">Dedicated Tenant Isolation</h2><p className="mt-1 text-xs text-slate-500">Strict org-level RBAC, private S3 storage, and immutable security audit trails.</p></Card>
          <Card><h2 className="font-semibold">Scoped Developer APIs</h2><p className="mt-1 text-xs text-slate-500">REST APIs, rotatable API keys, and signed webhooks for SAP/Tally/ERP workflows.</p></Card>
          <Card><h2 className="font-semibold">Authorized Feed Adapters</h2><p className="mt-1 text-xs text-slate-500">Plug in licensed procurement aggregators and internal corporate tender feeds.</p></Card>
        </div>
        <Link href="/contact"><Button>Request Enterprise Walkthrough</Button></Link>
      </main>
      <PublicFooter />
    </div>
  );
}
