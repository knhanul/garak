import type { MetadataRoute } from 'next';
import { env } from '@/lib/env.ts';
export const dynamic = 'force-dynamic';
export default function robots(): MetadataRoute.Robots { return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/auth', '/me', '/search'] }, sitemap: `${env.siteUrl}/sitemap.xml` }; }
