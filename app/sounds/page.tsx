import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { FilterBar } from '@/components/FilterBar.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { TORI } from '@/config/genres.ts';
import { taste } from '@/lib/current.ts';
import { getTechniques, searchClips } from '@/lib/data.ts';
import { getTracks, names, soundFacets } from '@/lib/portal.ts';
export const metadata: Metadata = { title: '소리 탐구', description: '국립국악원 음원을 시김새, 장단, 토리, 갈래, 정서, 빠르기로 찾아 듣습니다.' };
type S = { [k: string]: string | string[] | undefined };
const KEYS = ['technique', 'instrument', 'genre', 'jangdan', 'tori', 'emotion', 'tempo', 'span', 'kind', 'q'] as const;
export default async function Page({ searchParams }: { searchParams: Promise<S> }) {
  const sp = await searchParams, g = (k: string) => typeof sp[k] === 'string' ? (sp[k] as string).slice(0, 60) : undefined, page = Math.min(20, Math.max(1, Number(g('page')) || 1));
  const f = Object.fromEntries(KEYS.map(k => [k, g(k)])) as Record<(typeof KEYS)[number], string | undefined>, track = g('view') === 'track', whole = { ...f, technique: undefined };
  const [{ all }, techs, facets, r, other] = await Promise.all([taste(), getTechniques(), soundFacets(track ? whole : f, !track), track ? getTracks({ ...whole, page: 1, size: 24 * page }).then(x => ({ total: x.total, clips: x.tracks })) : searchClips({ ...f, page: 1, size: 24 * page }), track ? searchClips({ ...f, size: 1 }) : getTracks({ ...whole, size: 1 })]);
  const nm = names(all), t = track ? undefined : techs.find(x => x.slug === f.technique), q = (v: Partial<typeof f> & { view?: string; page?: string }) => { const n = new URLSearchParams(Object.entries({ ...f, ...v }).filter((e): e is [string, string] => !!e[1])); return `/sounds${n.size ? `?${n}` : ''}`; }, tori = f.tori ? TORI[`gk:tori.${f.tori}`] : undefined;
  const title = [f.instrument && nm.inst([f.instrument])[0], f.genre && nm.genre([f.genre])[0], f.jangdan, tori?.name, t?.name].filter(Boolean).join(', ') || (f.q ? `‘${f.q}’ 소리` : track ? '곡 전체로 듣기' : '한 음이 움직이는 순간');
  return <div className="wrap page"><header className="page-head"><h1>{title}</h1><p>{t ? `${t.short}. ${t.listen}` : tori ? tori.line : track ? '국립국악원이 악기 하나씩 녹음한 음원을 처음부터 끝까지 듣습니다.' : '누르면 표시된 시김새가 앞뒤 2초와 함께 들립니다. 이름을 몰라도 괜찮아요.'}</p></header>
    <nav className="switch" aria-label="듣는 단위"><Link href={q({})} aria-current={track ? undefined : 'page'}>시김새 구간</Link><Link href={q({ view: 'track', technique: undefined })} aria-current={track ? 'page' : undefined}>곡 전체</Link><Link href="/compare">두 소리 비교</Link></nav>
    <Suspense><FilterBar total={r.total} unit={track ? '곡' : '구간'} lead={2} groups={[
      ...(track ? [] : [{ key: 'technique', label: '표현', options: techs.flatMap(x => { const n = facets.techniques.find(y => y.value === x.slug)?.n; return n ? [{ value: x.slug, label: x.name, n }] : []; }) }]),
      { key: 'instrument', label: '악기', options: all.flatMap(i => { const n = facets.instruments.find(y => y.value === i.slug)?.n; return n ? [{ value: i.slug, label: i.name, n }] : []; }) }, { key: 'genre', label: '갈래', options: facets.genres }, { key: 'jangdan', label: '장단', options: facets.jangdan.map(x => ({ value: x.value, label: x.value, n: x.n })) },
      { key: 'tori', label: '토리', options: facets.tori }, { key: 'emotion', label: '듣는 사람들이 고른 느낌', options: facets.emotions.map(x => ({ value: x.value, label: x.value })) }, { key: 'tempo', label: '빠르기', options: facets.tempo }, { key: 'span', label: '곡 길이', options: facets.span }]} /></Suspense>
    {r.clips.length ? <><ul className="rows rows-wide">{r.clips.map(c => <SoundRow key={c.id} clip={c} />)}</ul>{r.clips.length < r.total && page < 20 && <Link className="btn btn-line more-btn" href={q({ view: track ? 'track' : undefined, page: String(page + 1) })} scroll={false} replace>더 보기</Link>}</>
      : <div className="empty"><h2>{other.total ? track ? '곡 전체는 없고 시김새 구간만 있어요' : '이 조건에는 시김새 표시가 없어요' : '이 조건에 맞는 소리가 아직 없어요'}</h2><p>{other.total ? `같은 조건으로 ${track ? '표시된 구간' : '곡 전체'} ${other.total.toLocaleString('ko-KR')}개를 들을 수 있습니다.` : '조건을 하나 빼 보세요. 원본에 장단이나 토리가 적히지 않은 음원도 많습니다.'}</p><div className="empty-act">{other.total > 0 && <Link className="btn btn-main" href={q({ view: track ? undefined : 'track', technique: undefined })}>{track ? '시김새 구간 듣기' : '곡 전체로 듣기'}</Link>}<Link className={`btn ${other.total ? 'btn-line' : 'btn-main'}`} href="/sounds">모든 소리 보기</Link></div></div>}
    <p className="hint">장단, 토리, 갈래는 국립국악원 원본 표기를 따릅니다. 원본에 적혀 있지 않은 음원은 그 조건으로 찾을 수 없어요.</p>
  </div>;
}
