'use client';

import React from 'react';
import { AlertTriangle, Sparkles, ShieldCheck, Info } from 'lucide-react';
import { clsx } from 'clsx';

export function cn(...inputs: Array<string | undefined | null | false>) {
  return clsx(inputs);
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary:
      'bg-[#2563EB] text-white shadow-sm hover:bg-[#1D4ED8] focus-visible:ring-[#2563EB]',
    secondary:
      'bg-[#0F172A] text-white shadow-sm hover:bg-slate-800 dark:bg-slate-100 dark:text-[#0F172A] dark:hover:bg-slate-200',
    outline:
      'border border-slate-200 bg-white text-slate-700 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800',
    ghost:
      'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white',
    danger: 'bg-[#DC2626] text-white shadow-sm hover:bg-red-700',
  };
  const sizes = {
    sm: 'h-8 px-3 text-xs',
    md: 'h-9 px-4 text-sm',
    lg: 'h-11 px-6 text-sm',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50',
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'rounded-xl border border-slate-200/90 bg-white p-5 shadow-[0_1px_3px_rgba(15,23,42,0.04)] dark:border-slate-800 dark:bg-[#0F172A]',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function Badge({
  children,
  tone = 'neutral',
  className,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'blue' | 'teal' | 'green' | 'amber' | 'red';
  className?: string;
}) {
  const tones = {
    neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
    blue: 'bg-blue-50 text-[#1D4ED8] dark:bg-blue-950/60 dark:text-blue-300',
    teal: 'bg-teal-50 text-teal-700 border border-teal-200/80 dark:bg-teal-950/50 dark:text-teal-300 dark:border-teal-800',
    green: 'bg-emerald-50 text-[#16A34A] dark:bg-emerald-950/50 dark:text-emerald-400',
    amber: 'bg-amber-50 text-amber-800 border border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800',
    red: 'bg-red-50 text-[#DC2626] dark:bg-red-950/50 dark:text-red-400',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium tracking-tight',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function ProvenanceBadge({
  kind,
}: {
  kind: 'OFFICIAL' | 'AI' | 'SELF_DECLARED' | 'VERIFIED' | 'DEMO';
}) {
  if (kind === 'DEMO') {
    return (
      <Badge tone="amber">
        <AlertTriangle className="h-3 w-3" /> DEMO RECORD
      </Badge>
    );
  }
  if (kind === 'AI') {
    return (
      <Badge tone="teal">
        <Sparkles className="h-3 w-3" /> AI Analysis
      </Badge>
    );
  }
  if (kind === 'VERIFIED') {
    return (
      <Badge tone="green">
        <ShieldCheck className="h-3 w-3" /> Verified
      </Badge>
    );
  }
  if (kind === 'SELF_DECLARED') {
    return (
      <Badge tone="neutral">
        <Info className="h-3 w-3" /> Self-Declared
      </Badge>
    );
  }
  return (
    <Badge tone="blue">
      <ShieldCheck className="h-3 w-3" /> Official Source
    </Badge>
  );
}

export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-[#0F172A]">
      <div className="h-4 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-3 h-5 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-4 h-3 w-full rounded bg-slate-100 dark:bg-slate-800/60" />
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white/80 p-10 text-center dark:border-slate-700 dark:bg-slate-900/40">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mt-1.5 max-w-md text-sm text-slate-500 dark:text-slate-400">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
