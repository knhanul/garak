import Link from 'next/link';
import { FilmCard, FilmHit, FilmLink, FilmMeta, Thumb } from '@/components/Film.tsx';
import { GenreDial } from '@/components/GenreDial.tsx';
import { Icon } from '@/components/Icon.tsx';
import { ListCard } from '@/components/ListCard.tsx';
import { PairPlayer } from '@/components/PairPlayer.tsx';
import { Photo } from '@/components/Photo.tsx';
import { PickInstrument } from '@/components/PickInstrument.tsx';
import { PlayKey } from '@/components/PlayKey.tsx';
import { ShowRow } from '@/components/ShowRow.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { taste } from '@/lib/current.ts';
import { dayNo, getPairs, getPlaylists, getStories, searchClips } from '@/lib/data.ts';
import { eun, eul, kst } from '@/lib/format.ts';
import { genreSamples, genreStats, getFilms, getShows, getTracks, instrumentSamples, mixed, names, soonShows, todayFilms } from '@/lib/portal.ts';

/** 홈은 어떤 악기에도 기울지 않는다. 고른 악기는 아래의 한 칸에만 나타난다. */
export default async function Home() {
  const { all, inst, listenOnly } = await taste(), day = dayNo(), turn = <T,>(xs: T[], n = day) => xs.length ? [...xs.slice(n % xs.length), ...xs.slice(0, n % xs.length)] : xs;
  const today = await todayFilms(4), [main, ...rail] = today, used = today.map(f => f.videoId);
  const [stats, samples, shows, fresh, picks, pairs, stories, lists] = await Promise.all([genreStats(), genreSamples(), soonShows(4), getFilms({ sort: 'new', size: 3, not: used }), getFilms({ sort: 'pick', size: 40, not: used }), getPairs(), getStories(), getPlaylists()]);
  const nm = names(all), kin = new Set([...used, ...fresh.films.map(f => f.videoId)]), chosen = mixed(picks.films.filter(f => f.pick && !f.short && !kin.has(f.videoId)), day).slice(0, 5), pair = turn(pairs)[0], story = turn(stories)[0], tales = stories.filter(s => s !== story), soon = shows[0] && new Date(shows[0].startsAt).getTime() - new Date().getTime() < 7 * 86_400_000;
  return <>
    {main && <section className="hero" aria-labelledby="today"><div className="wrap hero-in"><header className="hero-head"><h1 id="today">오늘의 국악</h1><p>{kst.full(new Date())}</p></header>
      <div className="hero-main"><FilmHit film={main} className="hero-shot"><Thumb id={main.videoId} size="hq720" sizes="(min-width: 900px) 60vw, 100vw" priority /><span className="sr">{main.title}, {main.embeddable ? '이 화면에서 보기' : 'YouTube에서 보기'}</span></FilmHit><div className="hero-copy"><h2>{main.title}</h2>{main.note && <p>{main.note}</p>}<FilmMeta film={main} /><FilmLink id={main.videoId} className="btn btn-main"><Icon name="play" />YouTube에서 보기</FilmLink></div></div>
      {rail.length > 0 && <ul className="hero-rail">{rail.map(f => <li key={f.videoId}><FilmHit film={f} className="hero-side"><Thumb id={f.videoId} /><span><em>{nm.genre(f.genres)[0]}</em><b>{f.title}</b></span></FilmHit></li>)}</ul>}</div></section>}

    <section className="wrap sec week"><div><h2>{soon ? '이번 주부터 볼 공연' : '다가오는 공연'}</h2>{shows.length ? <ul className="gigs">{shows.map(s => <ShowRow key={s.id} show={s} tags={nm.genre(s.genres).slice(0, 2)} />)}</ul> : <p className="hint">확인된 다음 공연이 아직 없어요.</p>}<Link className="more" href="/performances">공연 일정 모두 보기</Link></div>
      <div><h2>새로 올라온 영상</h2><div className="week-new">{fresh.films.map(f => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} note={false} />)}</div></div></section>

    {chosen.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>누니 가락이 고른 영상</h2><Link className="more" href="/listen">영상 모두 보기</Link></div><div className="picks">{chosen.map((f, i) => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} big={i === 0} note={i === 0} />)}</div></section>}

    <section className="wrap sec"><div className="sec-head"><h2>갈래별로 만나기</h2><p>동그란 단추를 누르면 그 갈래의 국립국악원 음원이 바로 들립니다.</p></div><GenreDial items={stats.map(g => ({ slug: g.slug, name: g.name, line: g.line, films: g.films, sounds: g.sounds, clip: samples.get(g.slug) ?? null }))} /></section>

    {pair && <section className="wrap sec sec-split lab"><div className="sec-head"><h2>{pair.title}</h2><p>{pair.note}</p><Link className="more" href={`/compare?a=${pair.a.id}&b=${pair.b.id}`}>느리게, 반복해서 비교하기</Link><Link className="more" href="/sounds">다른 소리 찾기</Link></div><PairPlayer a={pair.a} b={pair.b} /></section>}

    {!listenOnly && (inst ? <Mine slug={inst.slug} all={all} /> : <section className="wrap sec"><div className="ask"><div><h2>연주하는 악기가 있나요?</h2><p>하나 고르면 그 악기의 영상과 소리, 공연을 이 자리에 모아 드립니다. 나머지 화면은 그대로예요.</p></div><PickInstrument instruments={all.map(({ slug, name, photo, family }) => ({ slug, name, photo, family }))} current={null}>내 악기 고르기</PickInstrument></div></section>)}

    {story && <section className="feature"><Link href={`/stories/${story.slug}`}><Photo name={story.photo ?? 'pyeonjong'} sizes="(min-width: 900px) 58vw, 100vw" decorative /><div><h2>{story.title}</h2><p>{story.dek}</p></div></Link></section>}
    {tales.length > 0 && <section className="wrap tales-line"><ul>{tales.slice(0, 3).map(s => <li key={s.slug}><Link href={`/stories/${s.slug}`}><b>{s.title}</b><span>{s.dek}</span></Link></li>)}</ul><Link className="more" href="/stories">국악 이야기 모두 보기</Link></section>}

    {lists.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>한 번 눌러 끝까지 듣기</h2><Link className="more" href="/listen?view=lists">재생목록 모두 보기</Link></div><div className="pls">{turn(lists).slice(0, 3).map(l => <ListCard key={l.slug} list={l} />)}</div></section>}
    {!listenOnly && <More all={all} skip={inst?.slug} />}
  </>;
}
type Insts = Awaited<ReturnType<typeof taste>>['all'];
async function More({ all, skip }: { all: Insts; skip?: string }) {
  const day = dayNo(), list = all.filter(i => i.slug !== skip && i.sounds > 0), k = list.length ? (day * 3) % list.length : 0, row = [...list.slice(k), ...list.slice(0, k)].slice(0, 6), play = await instrumentSamples();
  return row.length ? <section className="wrap sec"><div className="sec-row"><h2>오늘 만나는 악기</h2><Link className="more" href="/instruments">악기 모두 보기</Link></div><ul className="insts">{row.map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><Photo name={i.photo} sizes="220px" decorative /><b>{i.name}</b></Link><div className="insts-line"><span>{i.tagline}</span>{play.get(i.slug) && <PlayKey clip={play.get(i.slug)!} label={`${i.name} 소리`} />}</div></li>)}</ul></section> : null;
}
async function Mine({ slug, all }: { slug: string; all: Insts }) {
  const inst = all.find(i => i.slug === slug)!, nm = names(all), [films, clips, tracks, shows] = await Promise.all([getFilms({ instrument: slug, size: 3 }), searchClips({ instrument: slug, size: 4 }), getTracks({ instrument: slug, size: 4 }), getShows({ instrument: slug, size: 2 })]), sounds = clips.clips.length ? clips.clips : tracks.tracks;
  return <section className="mine" aria-labelledby="mine"><div className="wrap"><div className="sec-row"><h2 id="mine">{eul(inst.name)} 연주하는 분께</h2><PickInstrument className="btn btn-quiet" instruments={all.map(({ slug, name, photo, family }) => ({ slug, name, photo, family }))} current={slug}>악기 바꾸기</PickInstrument></div>
    <div className="mine-in"><div className="mine-films">{films.films.length ? films.films.slice(0, 2).map(f => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} note={false} />) : <p className="hint">{eun(inst.name)} 아직 확인된 영상이 없어요. 소리부터 들어 보세요.</p>}</div><div>{sounds.length > 0 && <ul className="rows">{sounds.map(c => <SoundRow key={c.id} clip={c} showInstrument={false} />)}</ul>}{shows.length > 0 && <ul className="gigs">{shows.map(s => <ShowRow key={s.id} show={s} />)}</ul>}<Link className="more" href={`/instruments/${slug}`}>{inst.name} 모두 보기</Link></div></div></div></section>;
}
