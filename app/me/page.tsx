import type { Metadata } from 'next';
import { Me } from '@/components/Me.tsx';
import { loginReady } from '@/lib/auth.ts';
import { taste } from '@/lib/current.ts';
import { getPlaylists } from '@/lib/data.ts';
import { getEditions } from '@/lib/editions.ts';
export const metadata: Metadata = { title: '나의 가락', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const [lists, eds, t, { login }] = await Promise.all([getPlaylists(), getEditions(), taste(), searchParams]);
  return <Me loginReady={loginReady()} notice={login === 'failed' ? '로그인을 마치지 못했어요. 이 기기의 기록은 그대로 있습니다.' : login === 'preparing' ? '누니ID 연결을 준비하고 있어요. 지금은 이 기기에 저장됩니다.' : null} taste={{ taste: t.likes, instruments: t.all.map(i => ({ slug: i.slug, name: i.name, class: i.class })) }} lists={[...eds.map(e => ({ slug: e.slug, title: e.title, n: e.films.length, youtubeId: e.official })), ...lists.map(l => ({ slug: l.slug, youtubeId: l.youtubeId, title: l.title, n: l.itemCount ?? l.items.length }))]} />;
}
