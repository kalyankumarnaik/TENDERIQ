'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Search,
  Briefcase,
  Calculator,
  FolderLock,
  Sparkles,
  Calendar,
  Users,
  Building2,
  Truck,
  FileText,
  BarChart3,
  GraduationCap,
  CreditCard,
  Code2,
  ShieldAlert,
  Sun,
  Moon,
  Menu,
  X,
  LogOut,
  Command,
  Bell,
  ChevronRight,
  Upload,
} from 'lucide-react';
import { TENDERIQ_BRAND } from '@tenderiq/config';
import { useAuth } from '@/lib/auth-context';
import { useTheme } from './providers';
import { Button, cn } from './ui';

export function PublicNavbar() {
  const { user } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);

  const links = [
    { href: '/tenders', label: 'Tender Search' },
    { href: '/tenders/categories', label: 'Categories' },
    { href: '/ai-analyzer', label: 'AI Analyzer' },
    { href: '/marketplace', label: 'Marketplace' },
    { href: '/academy', label: 'Learning' },
    { href: '/pricing', label: 'Pricing' },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-[#0F172A]/95">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-[#0F172A] dark:text-white">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-bold text-white">
              TQ
            </span>
            <span className="text-lg tracking-tight">TenderIQ</span>
          </Link>
          <nav className="hidden items-center gap-5 md:flex" aria-label="Primary navigation">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm font-medium text-slate-600 transition-colors hover:text-[#2563EB] dark:text-slate-300 dark:hover:text-blue-400"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
          {user ? (
            <Link href="/dashboard">
              <Button size="sm">Open Workspace</Button>
            </Link>
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <Link href="/login">
                <Button variant="ghost" size="sm">Sign In</Button>
              </Link>
              <Link href="/register">
                <Button size="sm">Get Started</Button>
              </Link>
            </div>
          )}
          <button
            type="button"
            className="rounded-lg p-2 md:hidden"
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 dark:border-slate-800 dark:bg-[#0F172A] md:hidden">
          <div className="flex flex-col gap-3">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setMobileOpen(false)}
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                {l.label}
              </Link>
            ))}
            {!user && (
              <div className="flex gap-2 pt-2">
                <Link href="/login" className="flex-1"><Button variant="outline" className="w-full" size="sm">Sign In</Button></Link>
                <Link href="/register" className="flex-1"><Button className="w-full" size="sm">Register</Button></Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

export function PublicFooter() {
  return (
    <footer className="border-t border-slate-200 bg-[#0F172A] text-slate-300 dark:border-slate-800">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div>
            <div className="flex items-center gap-2 text-lg font-bold text-white">
              <span className="flex h-7 w-7 items-center justify-center rounded bg-[#2563EB] text-xs">TQ</span>
              TenderIQ
            </div>
            <p className="mt-2 text-xs text-slate-400">{TENDERIQ_BRAND.tagline}</p>
            <p className="mt-3 text-xs leading-relaxed text-slate-400">
              {TENDERIQ_BRAND.disclaimer}
            </p>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Discovery</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/tenders" className="hover:text-white">Tender Search</Link></li>
              <li><Link href="/tenders/latest" className="hover:text-white">Latest Tenders</Link></li>
              <li><Link href="/tenders/states" className="hover:text-white">State-wise Tenders</Link></li>
              <li><Link href="/tenders/central" className="hover:text-white">Central Government</Link></li>
              <li><Link href="/tenders/psu" className="hover:text-white">PSU Tenders</Link></li>
              <li><Link href="/tenders/results" className="hover:text-white">Tender Award Results</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Platform</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/ai-analyzer" className="hover:text-white">AI Tender Analyzer</Link></li>
              <li><Link href="/marketplace" className="hover:text-white">Business Marketplace</Link></li>
              <li><Link href="/academy" className="hover:text-white">Learning Center</Link></li>
              <li><Link href="/resources" className="hover:text-white">Procurement Resources</Link></li>
              <li><Link href="/pricing" className="hover:text-white">Pricing</Link></li>
              <li><Link href="/enterprise" className="hover:text-white">Enterprise Solutions</Link></li>
            </ul>
          </div>
          <div>
            <h4 className="text-sm font-semibold text-white">Company & Legal</h4>
            <ul className="mt-3 space-y-2 text-xs">
              <li><Link href="/about" className="hover:text-white">About Us</Link></li>
              <li><Link href="/blog" className="hover:text-white">Insights & Blog</Link></li>
              <li><Link href="/help" className="hover:text-white">Help Center</Link></li>
              <li><Link href="/contact" className="hover:text-white">Contact Us</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-white">Privacy Policy</Link></li>
              <li><Link href="/legal/terms" className="hover:text-white">Terms & Conditions</Link></li>
              <li><Link href="/legal/cookies" className="hover:text-white">Cookie Preferences</Link></li>
              <li><Link href="/legal/disclaimer" className="hover:text-white">Official Disclaimer</Link></li>
            </ul>
          </div>
        </div>
        <div className="mt-10 flex flex-col items-start justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} TenderIQ. Independent Procurement Intelligence Platform.</p>
          <p>Official Portal References: eprocure.gov.in · gem.gov.in · ireps.gov.in</p>
        </div>
      </div>
    </footer>
  );
}

const APP_NAV = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/tenders', label: 'Discover Tenders', icon: Search },
  { href: '/ingestion', label: 'Import / Upload NIT', icon: Upload },
  { href: '/workspace', label: 'Bid Workspace', icon: Briefcase },
  { href: '/calculator', label: 'Bid Calculator & BOQ', icon: Calculator },
  { href: '/assistant', label: 'AI Tender Assistant', icon: Sparkles },
  { href: '/vault', label: 'Document Vault', icon: FolderLock },
  { href: '/calendar', label: 'Calendar & Deadlines', icon: Calendar },
  { href: '/supply-chain', label: 'Suppliers & RFQs', icon: Truck },
  { href: '/contracts', label: 'Contracts & Finance', icon: FileText },
  { href: '/analytics', label: 'BI Analytics', icon: BarChart3 },
  { href: '/marketplace', label: 'Business Network', icon: Building2 },
  { href: '/consultants', label: 'Consultants', icon: Users },
  { href: '/academy', label: 'Learning Academy', icon: GraduationCap },
  { href: '/onboarding', label: 'Business Profile', icon: Building2 },
  { href: '/billing', label: 'Plan & Billing', icon: CreditCard },
  { href: '/developer', label: 'Developer API', icon: Code2 },
  { href: '/admin', label: 'Admin Console', icon: ShieldAlert },
];

export function AppShell({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [collapsed, setCollapsed] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const filteredCmds = APP_NAV.filter((n) =>
    n.label.toLowerCase().includes(cmdQuery.toLowerCase()),
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] dark:bg-[#020617]">
      <aside
        className={cn(
          'hidden flex-col border-r border-slate-200 bg-white transition-all dark:border-slate-800 dark:bg-[#0F172A] lg:flex',
          collapsed ? 'w-16' : 'w-64',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
          <Link href="/dashboard" className="flex items-center gap-2 font-bold text-[#0F172A] dark:text-white">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#2563EB] text-xs font-bold text-white">
              TQ
            </span>
            {!collapsed && <span>TenderIQ</span>}
          </Link>
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Collapse sidebar"
            className="rounded p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Menu className="h-4 w-4" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto p-2" aria-label="Workspace navigation">
          {APP_NAV.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            if (
              item.href === '/admin' &&
              user &&
              !['PLATFORM_ADMIN', 'SUPER_ADMIN'].includes(user.role)
            ) {
              return null;
            }
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                  active
                    ? 'bg-blue-50 text-[#2563EB] dark:bg-blue-950/60 dark:text-blue-400'
                    : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800',
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span className="truncate">{item.label}</span>}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          <button
            type="button"
            onClick={async () => {
              await logout();
              router.push('/login');
            }}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      <div className="flex flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/95 px-4 backdrop-blur dark:border-slate-800 dark:bg-[#0F172A]/95 sm:px-6">
          <div className="flex items-center gap-2 text-sm">
            <Link href="/dashboard" className="text-slate-500 hover:text-slate-800 dark:text-slate-400">
              Workspace
            </Link>
            <ChevronRight className="h-4 w-4 text-slate-400" />
            <h1 className="font-semibold text-slate-900 dark:text-white">{title}</h1>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              className="hidden items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs text-slate-500 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 sm:flex"
            >
              <Command className="h-3.5 w-3.5" />
              <span>Quick Jump...</span>
              <kbd className="rounded bg-white px-1.5 py-0.5 text-[10px] shadow-sm dark:bg-slate-800">
                Ctrl+K
              </kbd>
            </button>
            <Link
              href="/notifications"
              aria-label="Notifications"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Bell className="h-4 w-4" />
            </Link>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
            </button>
            {user && (
              <Link href="/settings" className="hidden rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium dark:border-slate-700 sm:block">
                {user.profile?.fullName || user.email}
              </Link>
            )}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">{children}</main>
      </div>

      {cmdOpen && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-black/50 p-4 pt-20"
          onClick={() => setCmdOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-3 shadow-2xl dark:border-slate-700 dark:bg-[#0F172A]"
            onClick={(e) => e.stopPropagation()}
          >
            <input
              autoFocus
              value={cmdQuery}
              onChange={(e) => setCmdQuery(e.target.value)}
              placeholder="Jump to module (e.g. Vault, Calculator, Tenders, Admin)..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm outline-none focus:border-[#2563EB] dark:border-slate-700 dark:bg-slate-900"
            />
            <div className="mt-2 max-h-72 overflow-y-auto">
              {filteredCmds.map((c) => {
                const Icon = c.icon;
                return (
                  <button
                    key={c.href}
                    type="button"
                    onClick={() => {
                      setCmdOpen(false);
                      setCmdQuery('');
                      router.push(c.href);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Icon className="h-4 w-4 text-[#2563EB]" />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
