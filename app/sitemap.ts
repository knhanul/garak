import type { MetadataRoute } from 'next';
import { GENRES } from '@/config/genres.ts';
import { getInstruments, getPlaylists, getStories } from '@/lib/data.ts';
import { getEditions } from '@/lib/editions.ts';
import { env } from '@/lib/env.ts';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [insts, lists, stories, eds] = await Promise.all([getInstruments(), getPlaylists(), getStories(), getEditions()]), u = (p: string, o: object = {}) => ({ url: `${env.siteUrl}${p}`, ...o });
  return [u('/', { changeFrequency: 'daily' }), u('/listen', { changeFrequency: 'daily' }), u('/performances', { changeFrequency: 'daily' }), ...['/genres', '/instruments', '/sounds', '/stories', '/compare', '/about'].map(p => u(p)), ...GENRES.map(g => u(`/genres/${g.slug}`)), ...insts.map(i => u(`/instruments/${i.slug}`)), ...eds.map(e => u(`/listen/${e.slug}`, { lastModified: e.updatedAt })), ...lists.filter(l => !eds.some(e => e.slug === l.slug)).map(l => u(`/listen/${l.slug}`)), ...stories.map(s => u(`/stories/${s.slug}`, s.publishedAt ? { lastModified: new Date(s.publishedAt) } : {}))];
}
