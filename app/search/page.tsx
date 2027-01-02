import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { FilmCard } from '@/components/Film.tsx';
import { Icon } from '@/components/Icon.tsx';
import { EditionCard } from '@/components/EditionCard.tsx';
import { ListCard } from '@/components/ListCard.tsx';
import { ShowRow } from '@/components/ShowRow.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { TrackRow } from '@/components/TrackRow.tsx';
import { GENRES } from '@/config/genres.ts';
import { getInstruments, getPlaylists, getStories, getTechniques, searchClips } from '@/lib/data.ts';
import { getEditions } from '@/lib/editions.ts';
import { getFilms, getShows, getTracks, names } from '@/lib/portal.ts';
export const metadata: Metadata = { title: '검색', robots: { index: false } };
const TRY = ['범 내려온다', '지영희류', '진양', '깡깡이', '육자배기', '떠는 음', '종묘제례악', '흘러내리는 소리'];
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q, query = (typeof raw === 'string' ? raw : '').trim().slice(0, 60), words = query.toLowerCase().split(/\s+/).filter(Boolean), hit = (...t: (string | null | undefined)[]) => words.every(w => t.join(' ').toLowerCase().includes(w)), none0 = { total: 0 };
  const [insts, techs, lists, stories, clips, tracks, films, shows, editions] = await Promise.all([getInstruments(), getTechniques(), getPlaylists(), getStories(), query ? searchClips({ q: query, size: 6 }) : { ...none0, clips: [] }, query ? getTracks({ q: query, size: 6 }) : { ...none0, tracks: [] }, query ? getFilms({ q: query, size: 6 }) : { ...none0, films: [] }, query ? getShows({ q: query, size: 6 }) : [], getEditions()]);
  const nm = names(insts), on = <T,>(xs: T[], f: (x: T) => boolean) => query ? xs.filter(f) : [], I = on(insts, i => hit(i.name, ...i.aliases)), G = on(GENRES, g => hit(g.name, ...g.words)), S = on(stories, s => hit(s.title, s.dek)), E = on(editions, e => hit(e.title, e.blurb)), L = on(lists, l => hit(l.title, l.blurb, ...l.genres)), known = new Set(films.films.map(f => f.videoId)), V = query ? lists.flatMap(l => l.items.filter(v => v.availability === 'ok' && !known.has(v.videoId) && hit(v.title, v.channel)).map(v => ({ l, v }))) : [];
  const none = query && !I.length && !G.length && !films.total && !V.length && !S.length && !L.length && !E.length && !clips.total && !tracks.total && !shows.length;
  return <div className="wrap page"><h1 className="sr">검색</h1><Form action="/search" className="find" role="search"><label className="sr" htmlFor="q">찾을 말</label><input id="q" name="q" type="search" defaultValue={query} placeholder="곡, 악기, 연주자, 갈래" autoComplete="off" enterKeyHint="search" maxLength={60} /><button type="submit" className="btn btn-main"><Icon name="search" />찾기</button></Form>
    {!query && <section className="sec-in"><h2>이렇게 찾아보세요</h2><ul className="chips">{TRY.map(x => <li key={x}><Link href={`/search?q=${encodeURIComponent(x)}`}>{x}</Link></li>)}</ul></section>}
    {none && <div className="empty"><h2>‘{query}’에 맞는 것이 없어요</h2><p>짧게 줄이거나 갈래와 표현으로 찾아보세요.</p><ul className="chips">{GENRES.map(g => <li key={g.slug}><Link href={`/genres/${g.slug}`}>{g.name}</Link></li>)}{techs.map(t => <li key={t.slug}><Link href={`/sounds?technique=${t.slug}`}>{t.name}</Link></li>)}</ul></div>}
    {(I.length > 0 || G.length > 0) && <section className="sec-in"><h2>바로 가기</h2><ul className="lists">{G.map(g => <li key={g.slug}><Link href={`/genres/${g.slug}`}><b>{g.name}</b><span>{g.line}</span></Link></li>)}{I.map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><b>{i.name}</b><span>{i.family}</span></Link></li>)}</ul></section>}
    {(films.total > 0 || V.length > 0) && <section className="sec-in"><h2>영상 <span className="num">{films.total + V.length}</span></h2>{films.total > 0 && <div className="films">{films.films.map(f => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} />)}</div>}{V.length > 0 && <><h3>재생목록 안에서</h3><ol className="tracks">{V.slice(0, 8).map(({ l, v }) => <TrackRow key={l.slug + v.position} list={l} v={v} />)}</ol></>}</section>}
    {L.length + E.length > 0 && <section className="sec-in"><h2>재생목록</h2><div className="pls">{E.slice(0, 3).map(e => <EditionCard key={e.slug} edition={e} />)}{L.slice(0, 3).map(l => <ListCard key={l.slug} list={l} />)}</div></section>}
    {shows.length > 0 && <section className="sec-in"><h2>공연</h2><ul className="gigs">{shows.map(s => <ShowRow key={s.id} show={s} />)}</ul></section>}
    {(clips.total > 0 || tracks.total > 0) && <section className="sec-in"><h2>소리</h2><div className="two two-rows">{clips.total > 0 && <div><h3>시김새 구간 <span className="num">{clips.total.toLocaleString('ko-KR')}</span></h3><ul className="rows">{clips.clips.map(c => <SoundRow key={c.id} clip={c} />)}</ul>{clips.total > clips.clips.length && <Link className="more" href={`/sounds?q=${encodeURIComponent(query)}`}>구간 모두 보기</Link>}</div>}{tracks.total > 0 && <div><h3>곡 전체 <span className="num">{tracks.total.toLocaleString('ko-KR')}</span></h3><ul className="rows">{tracks.tracks.map(c => <SoundRow key={c.id} clip={c} />)}</ul>{tracks.total > tracks.tracks.length && <Link className="more" href={`/sounds?view=track&q=${encodeURIComponent(query)}`}>곡 모두 보기</Link>}</div>}</div></section>}
    {S.length > 0 && <section className="sec-in"><h2>국악 이야기</h2><ul className="lists">{S.map(s => <li key={s.slug}><Link href={`/stories/${s.slug}`}><b>{s.title}</b><span>{s.dek}</span></Link></li>)}</ul></section>}
  </div>;
}
