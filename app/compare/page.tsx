import type { Metadata } from 'next';
import { Compare } from '@/components/Compare.tsx';
import { taste } from '@/lib/current.ts';
import { dayNo, getClips, getInstruments, getPairs, getTechniques, searchClips, similarClips } from '@/lib/data.ts';
export const metadata: Metadata = { title: '두 소리 비교', description: '같은 시김새를 A와 B로 번갈아 듣습니다.' };
export default async function Page({ searchParams }: { searchParams: Promise<{ a?: string; b?: string }> }) {
  const { a, b } = await searchParams, { inst } = await taste(), pairs = await getPairs();
  const got = await getClips([a, b].filter((x): x is string => !!x)); let A = got.find(c => c.id === a), B = got.find(c => c.id === b); const missing = (!!a && !A) || (!!b && !B);
  const base = pairs.find(p => p.a.instrument === inst?.slug) ?? pairs[dayNo() % (pairs.length || 1)];
  if (!A && !B) { A = base?.a; B = base?.b; }
  A ??= (B && (await similarClips(B, 1))[0]) ?? (await searchClips({ size: 1 })).clips[0]; if (A) B ??= (await similarClips(A, 1))[0] ?? (await searchClips({ size: 2 })).clips.find(c => c.id !== A!.id);
  const [insts, techs] = await Promise.all([getInstruments(), getTechniques()]);
  if (!A || !B) return <div className="wrap page"><div className="empty"><h1>비교할 소리를 준비하고 있어요</h1></div></div>;
  const pair = pairs.find(p => p.a.id === A!.id && p.b.id === B!.id);
  return <Compare key={`${A.id}${B.id}`} a={A} b={B} title={pair?.title ?? (A.technique === B.technique ? `${A.techniqueName}, 두 가지` : `${A.techniqueName} 그리고 ${B.techniqueName}`)} note={pair?.note ?? techs.find(t => t.slug === A!.technique)?.listen ?? ''} missing={missing} pairs={pairs.filter(p => p !== pair).slice(0, 8)} instruments={insts.filter(i => i.sounds > 0).map(i => ({ slug: i.slug, name: i.name }))} techniques={techs.map(t => ({ slug: t.slug, name: t.name }))} />;
}
