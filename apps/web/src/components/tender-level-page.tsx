import React, { Suspense } from 'react';
import { PublicNavbar, PublicFooter } from '@/components/shell';
import { TenderExplorer } from '@/components/tender-explorer';

export interface TenderLevelPageProps {
  /** Optional authority tier preset (`CENTRAL`, `STATE`, or `PSU`). */
  presetLevel?: 'CENTRAL' | 'STATE' | 'PSU';
  /** Visible page heading passed to TenderExplorer. */
  heading: string;
  /** Accessible Suspense fallback label while search params resolve. */
  loadingLabel: string;
}

/**
 * Shared public layout wrapper for level-filtered and latest tender directory pages.
 * Keeps route components thin while preserving independent SSR/metadata entry points.
 */
export function TenderLevelPage({ presetLevel, heading, loadingLabel }: TenderLevelPageProps) {
  return (
    <div className="flex min-h-screen flex-col">
      <PublicNavbar />
      <main className="flex-1">
        <Suspense fallback={<div className="p-8 text-sm">{loadingLabel}</div>}>
          <TenderExplorer presetLevel={presetLevel} heading={heading} />
        </Suspense>
      </main>
      <PublicFooter />
    </div>
  );
}
