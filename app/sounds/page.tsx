import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { FilterBar } from '@/components/FilterBar.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { getFacets, getInstruments, getTechniques, searchClips } from '@/lib/data.ts';
export const metadata: Metadata = { title: '소리 탐색', description: '농현, 추성, 퇴성, 꺾는 음을 국립국악원 음원에서 구간째 듣습니다.' };
type S = { [k: string]: string | string[] | undefined };
export default async function Page({ searchParams }: { searchParams: Promise<S> }) {
  const sp = await searchParams, g = (k: string) => typeof sp[k] === 'string' ? (sp[k] as string).slice(0, 60) : undefined, page = Math.min(20, Math.max(1, Number(g('page')) || 1));
  const f = { instrument: g('instrument'), technique: g('technique'), emotion: g('emotion'), kind: g('kind'), q: g('q') };
  const [insts, techs, facets, r] = await Promise.all([getInstruments(), getTechniques(), getFacets(f.instrument), searchClips({ ...f, page: 1, size: 24 * page })]);
  const t = techs.find(x => x.slug === f.technique), i = insts.find(x => x.slug === f.instrument), next = new URLSearchParams(Object.entries(f).filter((e): e is [string, string] => !!e[1])); next.set('page', String(page + 1));
  return <div className="wrap page"><header className="page-head"><h1>{[i?.name, t?.name].filter(Boolean).join(' ') || '표현을 골라 들어 보세요'}</h1><p>{t ? `${t.short}. ${t.listen}` : '이름을 몰라도 괜찮아요. 누르면 표시된 구간이 앞뒤 2초와 함께 들립니다.'}</p></header>
    <Suspense><FilterBar total={r.total} unit="구간" groups={[
      { key: 'technique', label: '표현', options: techs.map(x => ({ value: x.slug, label: x.name, n: facets.techniques.find(y => y.slug === x.slug)?.n ?? 0 })) },
      { key: 'instrument', label: '악기', options: insts.filter(x => x.sounds > 0).map(x => ({ value: x.slug, label: x.name })) },
      { key: 'emotion', label: '듣는 사람들이 고른 느낌', options: facets.emotions.map(x => ({ value: x.name, label: x.name })) },
      { key: 'kind', label: '갈래', options: facets.kinds.slice(0, 12).map(x => ({ value: x.name, label: x.name.split('>').pop()! })) }]} /></Suspense>
    {r.clips.length ? <><ul className="rows rows-wide">{r.clips.map(c => <SoundRow key={c.id} clip={c} />)}</ul>{r.clips.length < r.total && page < 20 && <Link className="btn btn-line more-btn" href={`/sounds?${next}`} scroll={false} replace>더 보기</Link>}</>
      : <div className="empty"><h2>이 조건에 맞는 소리가 아직 없어요</h2><p>조건을 하나 빼거나 표현만 골라 보세요.</p><Link className="btn btn-main" href="/sounds">모든 소리 보기</Link></div>}
  </div>;
}
