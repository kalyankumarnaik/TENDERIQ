import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  transpilePackages: [
    '@tenderiq/config',
    '@tenderiq/types',
    '@tenderiq/ui',
    '@tenderiq/utils',
    '@tenderiq/validation',
  ],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
