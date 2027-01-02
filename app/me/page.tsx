import type { Metadata } from 'next';
import { Me } from '@/components/Me.tsx';
import { loginReady } from '@/lib/auth.ts';
import { taste } from '@/lib/current.ts';
import { getPlaylists } from '@/lib/data.ts';
import { getEditions } from '@/lib/editions.ts';
export const metadata: Metadata = { title: '나의 가락', robots: { index: false } };
export default async function Page() {
  const [lists, eds, t] = await Promise.all([getPlaylists(), getEditions(), taste()]);
  return <Me loginReady={loginReady()} taste={{ taste: t.likes, instruments: t.all.map(i => ({ slug: i.slug, name: i.name, class: i.class })) }} lists={[...eds.map(e => ({ slug: e.slug, title: e.title, n: e.films.length, youtubeId: e.official })), ...lists.map(l => ({ slug: l.slug, youtubeId: l.youtubeId, title: l.title, n: l.itemCount ?? l.items.length }))]} />;
}
