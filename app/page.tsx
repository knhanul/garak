import Link from 'next/link';
import { FilmCard, FilmHit, FilmLink, FilmMeta, Thumb } from '@/components/Film.tsx';
import { GenreDial } from '@/components/GenreDial.tsx';
import { Icon } from '@/components/Icon.tsx';
import { EditionCard } from '@/components/EditionCard.tsx';
import { ListCard } from '@/components/ListCard.tsx';
import { Resume } from '@/components/Resume.tsx';
import { AddButton, SaveButton } from '@/components/Save.tsx';
import { TasteButton } from '@/components/Taste.tsx';
import { PlayAll } from '@/components/TrackView.tsx';
import { PairPlayer } from '@/components/PairPlayer.tsx';
import { Photo } from '@/components/Photo.tsx';
import { PlayKey } from '@/components/PlayKey.tsx';
import { ShowRow } from '@/components/ShowRow.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { taste } from '@/lib/current.ts';
import { dayNo, getPairs, getPlaylists, getStories } from '@/lib/data.ts';
import { getEditions } from '@/lib/editions.ts';
import { kst } from '@/lib/format.ts';
import { forYou } from '@/lib/personal.ts';
import { genreSamples, genreStats, getFilms, instrumentSamples, mixed, names, soonShows } from '@/lib/portal.ts';
import { toItem } from '@/lib/queue.ts';
import { today as pickToday } from '@/lib/today.ts';

/** 홈은 어떤 악기에도 기울지 않는다. 고른 관심사는 오늘의 가락 바로 아래 한 자리에만 나타난다. */
export default async function Home() {
  const { all, inst, listenOnly, likes } = await taste(), day = dayNo(), turn = <T,>(xs: T[], n = day) => xs.length ? [...xs.slice(n % xs.length), ...xs.slice(0, n % xs.length)] : xs;
  const { films: today, again } = await pickToday(4), [main, ...rail] = today, used = today.map(f => f.videoId);
  const [stats, samples, shows, fresh, picks, pairs, stories, lists, mine, tv, eds] = await Promise.all([genreStats(), genreSamples(), soonShows(4), getFilms({ sort: 'new', size: 3, not: used }), getFilms({ sort: 'pick', size: 40, not: used }), getPairs(), getStories(), getPlaylists(), forYou(likes, all, used), getFilms({ own: true, sort: 'new', size: 4 }), getEditions()]);
  const nm = names(all), kin = new Set([...used, ...fresh.films.map(f => f.videoId)]), chosen = mixed(picks.films.filter(f => f.pick && !f.short && !kin.has(f.videoId)), day).slice(0, 5), pair = turn(pairs)[0], story = turn(stories)[0], tales = stories.filter(s => s !== story), soon = shows[0] && new Date(shows[0].startsAt).getTime() - new Date().getTime() < 7 * 86_400_000;
  return <>
    {main && <section className="hero" aria-labelledby="today"><div className="wrap hero-in"><header className="hero-head"><h1 id="today">오늘의 가락</h1><p>{again && '다시 듣는 연주, '}{kst.full(new Date())}</p></header>
      <div className="hero-main"><FilmHit film={main} className="hero-shot"><Thumb id={main.videoId} size="hq720" sizes="(min-width: 900px) 60vw, 100vw" priority /><span className="sr">{main.title}, {main.embeddable ? '이 화면에서 보기' : 'YouTube에서 보기'}</span></FilmHit><div className="hero-copy"><h2>{main.title}</h2>{main.note && <p>{main.note}</p>}<FilmMeta film={main} /><div className="hero-act"><PlayAll items={today.map(toItem)} list={null} listTitle="오늘의 가락">{today.length}편 이어 듣기</PlayAll><FilmLink id={main.videoId} className="btn btn-line">YouTube에서 보기<Icon name="out" size={18} /></FilmLink><span className="hero-keep"><AddButton items={[toItem(main)]} /><SaveButton kind="video" id={`v/${main.videoId}`} label={main.title} /></span></div></div></div>
      {rail.length > 0 && <ul className="hero-rail">{rail.map(f => <li key={f.videoId}><FilmHit film={f} className="hero-side"><Thumb id={f.videoId} /><span><em>{nm.genre(f.genres)[0]}</em><b>{f.title}</b></span></FilmHit></li>)}</ul>}</div></section>}

    {mine && (mine.films.length || mine.shows.length || mine.sound) ? <section className="mine" aria-labelledby="mine"><div className="wrap"><div className="sec-row"><h2 id="mine">나를 위한 가락</h2><TasteButton className="btn btn-quiet" long="관심사 바꾸기" o={{ taste: likes, instruments: all }} /></div><Resume />
      {mine.films.length > 0 && <div className="mine-films">{mine.films.map(({ film, why }) => <FilmCard key={film.videoId} film={film} note={false} why={why} />)}</div>}
      {(mine.sound || mine.shows.length > 0) && <div className="mine-more">{mine.sound && <div><p className="film-why">{mine.sound.why} 소리</p><ul className="rows"><SoundRow clip={mine.sound.clip} /></ul></div>}{mine.shows.length > 0 && <ul className="gigs">{mine.shows.map(({ show, why }) => <ShowRow key={show.id} show={show} why={why} />)}</ul>}</div>}</div></section>
      : <section className="wrap mine-none"><Resume /><p>{mine ? '고른 관심사에 맞는 자료가 아직 없어요.' : listenOnly ? '감상 전용으로 쓰고 있어요.' : '관심 악기를 고르면 이 자리에 맞춤 영상이 모입니다.'} <TasteButton className="link" long="관심 악기 설정" o={{ taste: likes, instruments: all }} /></p></section>}

    <section className="wrap sec week"><div><h2>{soon ? '이번 주부터 볼 공연' : '다가오는 공연'}</h2>{shows.length ? <ul className="gigs">{shows.map(s => <ShowRow key={s.id} show={s} tags={nm.genre(s.genres).slice(0, 2)} />)}</ul> : <p className="hint">확인된 다음 공연이 아직 없어요.</p>}<Link className="more" href="/performances">공연 일정 모두 보기</Link></div>
      <div><h2>새로 올라온 영상</h2><div className="week-new">{fresh.films.map(f => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} note={false} />)}</div></div></section>

    {tv.films.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>누니 국악 TV</h2>{tv.films[0].channelId && <a className="more" href={`https://www.youtube.com/channel/${tv.films[0].channelId}`} rel="noopener" target="_blank">공식 채널 가기</a>}</div><div className="films">{tv.films.slice(0, 3).map(f => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} note={false} />)}</div></section>}

    {chosen.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>누니 국악이 고른 연주</h2><Link className="more" href="/listen">영상 모두 보기</Link></div><div className="picks">{chosen.map((f, i) => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} big={i === 0} note={i === 0} />)}</div></section>}

    <section className="wrap sec"><div className="sec-head"><h2>갈래별로 만나기</h2><p>동그란 단추를 누르면 그 갈래의 국립국악원 음원이 바로 들립니다.</p></div><GenreDial items={stats.map(g => ({ slug: g.slug, name: g.name, line: g.line, films: g.films, sounds: g.sounds, clip: samples.get(g.slug) ?? null }))} /></section>

    {pair && <section className="wrap sec sec-split lab"><div className="sec-head"><h2>{pair.title}</h2><p>{pair.note}</p><Link className="more" href={`/compare?a=${pair.a.id}&b=${pair.b.id}`}>느리게, 반복해서 비교하기</Link><Link className="more" href="/sounds">다른 소리 찾기</Link></div><PairPlayer a={pair.a} b={pair.b} /></section>}

    {story && <section className="feature"><Link href={`/stories/${story.slug}`}><Photo name={story.photo ?? 'pyeonjong'} sizes="(min-width: 900px) 58vw, 100vw" decorative /><div><h2>{story.title}</h2><p>{story.dek}</p></div></Link></section>}
    {tales.length > 0 && <section className="wrap tales-line"><ul>{tales.slice(0, 3).map(s => <li key={s.slug}><Link href={`/stories/${s.slug}`}><b>{s.title}</b><span>{s.dek}</span></Link></li>)}</ul><Link className="more" href="/stories">국악 이야기 모두 보기</Link></section>}

    {eds.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>누니 국악 플레이리스트</h2><Link className="more" href="/listen?view=lists">재생목록 모두 보기</Link></div><div className="pls">{turn(eds).slice(0, 3).map((e, i) => <EditionCard key={e.slug} edition={e} turn={i} />)}</div></section>}
    {lists.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>YouTube에서 통째로 듣기</h2><Link className="more" href="/listen?view=lists">재생목록 모두 보기</Link></div><div className="pls">{turn(lists).slice(0, 3).map(l => <ListCard key={l.slug} list={l} />)}</div></section>}
    {!listenOnly && <More all={all} skip={inst?.slug} />}
  </>;
}
type Insts = Awaited<ReturnType<typeof taste>>['all'];
async function More({ all, skip }: { all: Insts; skip?: string }) {
  const day = dayNo(), list = all.filter(i => i.slug !== skip && i.sounds > 0), k = list.length ? (day * 3) % list.length : 0, row = [...list.slice(k), ...list.slice(0, k)].slice(0, 6), play = await instrumentSamples();
  return row.length ? <section className="wrap sec"><div className="sec-row"><h2>오늘 만나는 악기</h2><Link className="more" href="/instruments">악기 모두 보기</Link></div><ul className="insts">{row.map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><Photo name={i.photo} sizes="220px" decorative /><b>{i.name}</b></Link><div className="insts-line"><span>{i.tagline}</span>{play.get(i.slug) && <PlayKey clip={play.get(i.slug)!} label={`${i.name} 소리`} />}</div></li>)}</ul></section> : null;
}
