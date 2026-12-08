import React from 'react';
import Link from 'next/link';
import { Button, Card } from '@/components/ui';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <Card className="max-w-md text-center">
        <div className="text-sm font-semibold text-[#2563EB]">404</div>
        <h1 className="mt-1 text-xl font-bold text-slate-900 dark:text-white">Page Not Found</h1>
        <p className="mt-2 text-xs text-slate-500">
          The page or tender record you requested could not be found.
        </p>
        <div className="mt-5 flex justify-center gap-2">
          <Link href="/"><Button size="sm" variant="outline">Home</Button></Link>
          <Link href="/tenders"><Button size="sm">Browse Tenders</Button></Link>
        </div>
      </Card>
    </div>
  );
}
