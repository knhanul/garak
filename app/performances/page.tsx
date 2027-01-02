import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { FilmCard } from '@/components/Film.tsx';
import { FilterBar } from '@/components/FilterBar.tsx';
import { ShowRow } from '@/components/ShowRow.tsx';
import { GENRES } from '@/config/genres.ts';
import { taste } from '@/lib/current.ts';
import { kst } from '@/lib/format.ts';
import { getFilms, getShows, names, type Show } from '@/lib/portal.ts';
export const metadata: Metadata = { title: '공연·소식', description: '공식 안내에서 확인한 국악 공연의 날짜와 장소, 그리고 새로 올라온 영상입니다.' };
export default async function Page({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const sp = await searchParams, g = (k: string) => typeof sp[k] === 'string' ? (sp[k] as string).slice(0, 40) : undefined, f = { month: g('month'), genre: g('genre'), instrument: g('instrument'), region: g('region') };
  const [{ all, listenOnly }, every, shows, films] = await Promise.all([taste(), getShows(), getShows(f), getFilms({ sort: 'new', size: 4 })]), nm = names(all), has = (k: 'instruments' | 'genres', s: string) => every.filter(x => x[k].includes(s)).length;
  const months = [...new Set(every.map(s => kst.ym(new Date(s.startsAt))))], label = (m: string) => `${Number(m.slice(5))}월`, regions = [...new Set(every.map(s => s.region))], by = [...new Set(shows.map(s => kst.ym(new Date(s.startsAt))))], seen = every.map(s => s.checkedAt).sort().at(-1);
  const month = (m: string) => { const by = new Map<string, Show[]>(); for (const s of shows) if (kst.ym(new Date(s.startsAt)) === m) { const k = s.title + s.venue + kst.time(new Date(s.startsAt)); by.set(k, [...by.get(k) ?? [], s]); } return [...by.values()]; }; // 달마다 되풀이되는 상설 공연은 한 줄로 모은다
  return <div className="wrap page"><header className="page-head"><h1>공연과 소식</h1><p>공식 안내에서 날짜와 장소를 확인한 공연만 싣습니다. 누르면 예매와 자세한 안내가 있는 공식 화면이 열립니다.</p></header>
    <Suspense><FilterBar total={shows.length} unit="개 공연" lead={2} groups={[{ key: 'month', label: '언제', options: months.map(m => ({ value: m, label: label(m), n: every.filter(s => kst.ym(new Date(s.startsAt)) === m).length })) }, { key: 'genre', label: '갈래', options: GENRES.filter(x => has('genres', x.slug)).map(x => ({ value: x.slug, label: x.name })) }, ...(listenOnly ? [] : [{ key: 'instrument', label: '악기', options: all.filter(i => has('instruments', i.slug)).map(i => ({ value: i.slug, label: i.name })) }]), { key: 'region', label: '지역', options: regions.map(r => ({ value: r, label: r })) }]} /></Suspense>
    {shows.length ? by.map(m => <section key={m} className="month"><h2>{label(m)}</h2><ul className="gigs">{month(m).map(([s, ...also]) => <ShowRow key={s.id} show={s} also={also} tags={nm.genre(s.genres).slice(0, 3)} />)}</ul></section>) : <div className="empty"><h2>{every.length ? '이 조건에 맞는 공연이 없어요' : '확인된 다음 공연이 아직 없어요'}</h2><p>공식 일정이 나오면 확인한 뒤 올립니다.</p>{every.length > 0 && <Link className="btn btn-main" href="/performances">모든 공연 보기</Link>}</div>}
    <p className="hint">{seen && `${kst.date(new Date(seen))}에 확인한 일정입니다. `}시간과 장소는 바뀔 수 있으니 가기 전에 공식 안내를 다시 확인하세요. 지금은 국립국악원 서울 공연장 일정만 있습니다. <a href="https://www.gugak.go.kr/site/homepage/menu/viewMenu?menuid=001001002001001" rel="noopener">국립국악원 예매 안내</a></p>
    {films.films.length > 0 && <section className="sec"><div className="sec-row"><h2>새로 올라온 영상</h2><Link className="more" href="/listen?sort=new">최신 영상 보기</Link></div><div className="films">{films.films.slice(0, 3).map(x => <FilmCard key={x.videoId} film={x} tags={nm.film(x)} note={false} />)}</div></section>}
  </div>;
}
