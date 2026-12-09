import type { Metadata } from 'next';
import './globals.css';
import { Providers } from '@/components/providers';

export const metadata: Metadata = {
  title: {
    default: 'TenderIQ — Discover Opportunities. Bid Smarter.',
    template: '%s | TenderIQ',
  },
  description:
    'Independent Indian government tender discovery, AI NIT/RFP analysis, explainable eligibility assessment, smart bid calculation, and bid management platform.',
  openGraph: {
    title: 'TenderIQ — Discover Opportunities. Bid Smarter.',
    description:
      'Discover procurement opportunities, analyze tender documents with grounded AI citations, verify eligibility, and manage bids end-to-end.',
    type: 'website',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen font-sans">
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-[#2563EB] focus:px-4 focus:py-2 focus:text-xs focus:font-semibold focus:text-white"
        >
          Skip to main content
        </a>
        <Providers>
          <div id="main-content">{children}</div>
        </Providers>
      </body>
    </html>
  );
}
