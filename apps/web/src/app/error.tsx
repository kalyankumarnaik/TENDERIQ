'use client';

import React from 'react';
import { Button, Card } from '@/components/ui';

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4">
      <Card className="max-w-md text-center">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">Something went wrong</h2>
        <p className="mt-2 text-xs text-slate-500">{error.message || 'An unexpected error occurred.'}</p>
        <Button size="sm" className="mt-4" onClick={reset}>
          Try Again
        </Button>
      </Card>
    </div>
  );
}
