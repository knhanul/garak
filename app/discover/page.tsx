import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Icon } from '@/components/Icon.tsx';
import { Photo } from '@/components/Photo.tsx';
import { GENRES } from '@/config/genres.ts';
import { getInstruments, getStories } from '@/lib/data.ts';
import { getEditions } from '@/lib/editions.ts';
import { kst } from '@/lib/format.ts';
import { genreStats, soonShows } from '@/lib/portal.ts';
export const metadata: Metadata = { title: '탐색', description: '갈래, 악기, 공연, 이야기로 국악을 찾아갑니다.' };
/** 휴대폰 아래 메뉴의 ‘탐색’. 네 갈래 길과 검색을 한 화면에 둔다. */
export default async function Page() {
  const [insts, stories, shows, stats] = await Promise.all([getInstruments(), getStories(), soonShows(1), genreStats()]), show = shows[0], eds = await getEditions(), story = stories[0];
  return <div className="wrap page"><h1 className="sr">탐색</h1><Form action="/search" className="find" role="search"><label className="sr" htmlFor="dq">찾을 말</label><input id="dq" name="q" type="search" placeholder="곡, 악기, 연주자, 갈래" autoComplete="off" enterKeyHint="search" maxLength={60} /><button type="submit" className="btn btn-main"><Icon name="search" /><span className="sr">찾기</span></button></Form>
    <section className="sec-in"><div className="sec-row"><h2>갈래·장르</h2><Link className="more" href="/genres">소리로 고르기</Link></div><ul className="words">{GENRES.map(g => <li key={g.slug}><Link href={`/genres/${g.slug}`}>{g.name} <span className="num">{stats.find(s => s.slug === g.slug)!.films + stats.find(s => s.slug === g.slug)!.sounds}</span></Link></li>)}</ul></section>
    <section className="sec-in"><div className="sec-row"><h2>악기</h2><Link className="more" href="/instruments">모두 보기</Link></div><ul className="strip">{insts.map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><Photo name={i.photo} sizes="130px" decorative /><b>{i.name}</b></Link></li>)}</ul></section>
    <section className="sec-in"><div className="sec-row"><h2>재생목록</h2><Link className="more" href="/listen?view=lists">모두 보기</Link></div><ul className="words">{eds.slice(0, 8).map(e => <li key={e.slug}><Link href={`/listen/${e.slug}`}>{e.title}</Link></li>)}</ul></section>
    {show && <section className="sec-in"><div className="sec-row"><h2>공연·소식</h2><Link className="more" href="/performances">일정 모두 보기</Link></div><p className="next-show"><b>{show.title}</b>{kst.full(new Date(show.startsAt))} {kst.time(new Date(show.startsAt))}, {show.venue}</p></section>}
    {story && <section className="sec-in"><div className="sec-row"><h2>국악 이야기</h2><Link className="more" href="/stories">모두 보기</Link></div><Link href={`/stories/${story.slug}`} className="tale-one"><Photo name={story.photo ?? 'pyeonjong'} sizes="40vw" decorative /><span><b>{story.title}</b>{story.dek}</span></Link></section>}
  </div>;
}
