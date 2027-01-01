import type { Metadata } from 'next';
import { Me } from '@/components/Me.tsx';
import { loginReady } from '@/lib/auth.ts';
import { getInstruments, getPlaylists } from '@/lib/data.ts';
export const metadata: Metadata = { title: '보관함', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ login?: string }> }) {
  const [lists, insts] = await Promise.all([getPlaylists(), getInstruments()]), { login } = await searchParams;
  return <Me loginReady={loginReady()} notice={login === 'failed' ? '로그인을 마치지 못했어요. 이 기기의 기록은 그대로 있습니다.' : login === 'preparing' ? '누니 ID 연결을 준비하고 있어요. 지금은 이 기기에 저장됩니다.' : null} instruments={insts.map(i => ({ slug: i.slug, name: i.name }))} lists={lists.map(l => ({ slug: l.slug, youtubeId: l.youtubeId, title: l.title, videos: l.items.map(v => v.videoId) }))} />;
}
