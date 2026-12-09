import type { MetadataRoute } from 'next';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.FRONTEND_URL || 'http://localhost:3000';
  const staticRoutes = [
    '',
    '/tenders',
    '/tenders/latest',
    '/tenders/categories',
    '/tenders/states',
    '/tenders/departments',
    '/tenders/central',
    '/tenders/state-govt',
    '/tenders/psu',
    '/tenders/results',
    '/ai-analyzer',
    '/marketplace',
    '/resources',
    '/academy',
    '/pricing',
    '/enterprise',
    '/about',
    '/blog',
    '/contact',
    '/help',
    '/legal/privacy',
    '/legal/terms',
    '/legal/cookies',
    '/legal/disclaimer',
  ];

  return staticRoutes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === '' || route === '/tenders' ? 'daily' : 'weekly',
    priority: route === '' ? 1 : 0.7,
  }));
}
