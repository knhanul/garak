import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { FilmCard } from '@/components/Film.tsx';
import { FilterBar } from '@/components/FilterBar.tsx';
import { EditionCard } from '@/components/EditionCard.tsx';
import { ListCard } from '@/components/ListCard.tsx';
import { GENRES } from '@/config/genres.ts';
import { taste } from '@/lib/current.ts';
import { getPlaylists } from '@/lib/data.ts';
import { getEditions } from '@/lib/editions.ts';
import { filmFacets, getFilms, LENGTHS, mixed, names } from '@/lib/portal.ts';
import { channelName } from '@/lib/video.ts';
export const metadata: Metadata = { title: '음악·영상', description: '국악 공식 채널과 연주자의 영상을 갈래, 악기, 분위기로 찾고 재생목록을 통째로 이어 듣습니다.' };
type S = Promise<{ [k: string]: string | string[] | undefined }>;
export default async function Page({ searchParams }: { searchParams: S }) {
  const sp = await searchParams, g = (k: string) => typeof sp[k] === 'string' ? (sp[k] as string).slice(0, 60) : undefined, page = Math.min(20, Math.max(1, Number(g('page')) || 1)), view = g('view') === 'lists' ? 'lists' : 'films';
  const f = { instrument: g('instrument'), genre: g('genre'), mood: g('mood'), form: g('form'), kind: g('kind'), channel: g('channel'), length: g('length') }, sort = g('sort') === 'new' ? 'new' as const : 'pick' as const;
  const [{ all, listenOnly }, every] = await Promise.all([taste(), getPlaylists()]), nm = names(all), keep = (v: string) => { const n = new URLSearchParams(Object.entries({ genre: f.genre, instrument: f.instrument }).filter((e): e is [string, string] => !!e[1])); if (v === 'lists') n.set('view', 'lists'); return `/listen${n.size ? `?${n}` : ''}`; };
  const head = <><header className="page-head"><h1>{[f.genre && nm.genre([f.genre])[0], f.instrument && nm.inst([f.instrument])[0]].filter(Boolean).join(', ') || '음악과 영상'}</h1><p>공식 채널과 연주자가 올린 국악 영상을 모았습니다.</p></header><nav className="switch" aria-label="보기"><Link href={keep('films')} aria-current={view === 'films' ? 'page' : undefined}>영상</Link><Link href={keep('lists')} aria-current={view === 'lists' ? 'page' : undefined}>재생목록</Link></nav></>;
  if (view === 'lists') {
    const mood = f.mood, lists = every.filter(l => (!f.instrument || l.instruments.includes(f.instrument)) && (!f.genre || l.genreSlugs.includes(f.genre)) && (!mood || l.moods.includes(mood))), eds = mood ? [] : await getEditions({ instrument: f.instrument, genre: f.genre }), moods = [...new Set(every.flatMap(l => l.moods))], gs = GENRES.filter(x => every.some(l => l.genreSlugs.includes(x.slug))), is = all.filter(i => i.playlists > 0);
    return <div className="wrap page">{head}<Suspense><FilterBar total={lists.length + eds.length} unit="개 목록" lead={listenOnly ? 1 : 2} groups={[{ key: 'genre', label: '갈래', options: gs.map(x => ({ value: x.slug, label: x.name })) }, { key: 'instrument', label: '악기', options: is.map(i => ({ value: i.slug, label: i.name })) }, { key: 'mood', label: '분위기', options: moods.map(v => ({ value: v, label: v })) }]} /></Suspense>
      {eds.length > 0 && <section><h2 className="pls-head">누니 국악이 엮은 목록</h2><p className="hint">여러 채널의 영상을 주제로 엮었습니다. 이 화면에서 이어 듣거나 내 목록으로 복사하세요.</p><div className="pls pls-all">{eds.map((e, i) => <EditionCard key={e.slug} edition={e} turn={i} />)}</div></section>}
      {lists.length > 0 && eds.length > 0 && <h2 className="pls-head">다른 채널이 만든 재생목록</h2>}{lists.length ? <div className="pls pls-all">{lists.map(l => <ListCard key={l.slug} list={l} />)}</div> : eds.length > 0 ? null : <div className="empty"><h2>이 조건에 맞는 재생목록이 아직 없어요</h2><p>영상 보기로 바꾸거나 조건을 하나 빼 보세요.</p><div className="empty-act"><Link className="btn btn-main" href={keep('films')}>같은 조건으로 영상 보기</Link><Link className="btn btn-line" href="/listen?view=lists">모든 재생목록</Link></div></div>}</div>;
  }
  const [facets, r] = await Promise.all([filmFacets(), Object.values(f).some(Boolean) || sort === 'new' ? getFilms({ ...f, sort, size: 24 * page }) : getFilms({ size: 480 }).then(x => ({ total: x.total, films: [...mixed(x.films.filter(v => v.pick)), ...mixed(x.films.filter(v => !v.pick))].slice(0, 24 * page) }))]), next = new URLSearchParams(Object.entries({ ...f, sort: sort === 'new' ? 'new' : undefined }).filter((e): e is [string, string] => !!e[1])); next.set('page', String(page + 1));
  const plain = !Object.values(f).some(Boolean), txt = (xs: { value: string; n: number }[]) => xs.map(x => ({ value: x.value, label: x.value, n: x.n }));
  return <div className="wrap page">{head}<Suspense><FilterBar total={r.total} unit="편" lead={listenOnly ? 1 : 2} sorts={[{ value: 'pick', label: '추천순' }, { value: 'new', label: '최신순' }]} groups={[
    { key: 'genre', label: '갈래', options: GENRES.flatMap(x => { const n = facets.genres.find(y => y.value === x.slug)?.n; return n ? [{ value: x.slug, label: x.name, n }] : []; }) },
    { key: 'instrument', label: '악기', options: all.flatMap(i => { const n = facets.instruments.find(y => y.value === i.slug)?.n; return n ? [{ value: i.slug, label: i.name, n }] : []; }) },
    { key: 'form', label: '연주 형태', options: txt(facets.forms) }, { key: 'mood', label: '분위기', options: txt(facets.moods) }, { key: 'kind', label: '무엇을 담았나', options: txt(facets.kinds) },
    { key: 'length', label: '길이', options: facets.lengths.length ? facets.lengths : f.length ? [{ value: f.length, label: LENGTHS[f.length]?.[0] ?? f.length }] : [] }, { key: 'channel', label: '채널', options: facets.channels.map(c => ({ value: c.value, label: channelName(c.label), n: c.n })) }]} /></Suspense>
    {r.films.length ? <><div className="films">{r.films.map((x, i) => <FilmCard key={x.videoId} film={x} tags={nm.film(x)} big={plain && sort === 'pick' && i === 0} />)}</div>{r.films.length < r.total && page < 20 && <Link className="btn btn-line more-btn" href={`/listen?${next}`} scroll={false} replace>더 보기</Link>}</>
      : <div className="empty"><h2>이 조건에 맞는 영상이 아직 없어요</h2><p>조건을 하나 빼거나 다른 갈래로 옮겨 보세요.</p><Link className="btn btn-main" href="/listen">모든 영상 보기</Link></div>}
    {plain && every.length > 0 && <section className="sec"><div className="sec-row"><h2>한 번 눌러 끝까지 듣기</h2><Link className="more" href="/listen?view=lists">재생목록 모두 보기</Link></div><div className="pls">{every.slice(0, 3).map(l => <ListCard key={l.slug} list={l} />)}</div></section>}
  </div>;
}
