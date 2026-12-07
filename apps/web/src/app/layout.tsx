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
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
