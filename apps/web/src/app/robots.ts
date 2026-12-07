import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  return {
    rules: [
      {
        userAgent: '*',
        allow: ['/', '/tenders', '/about', '/pricing', '/resources', '/academy', '/marketplace', '/blog', '/contact'],
        disallow: ['/dashboard', '/workspace', '/vault', '/admin', '/onboarding', '/settings', '/billing', '/api'],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
