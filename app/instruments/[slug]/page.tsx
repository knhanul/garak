import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FilmCard } from '@/components/Film.tsx';
import { ListCard } from '@/components/ListCard.tsx';
import { PairPlayer } from '@/components/PairPlayer.tsx';
import { Photo, photo } from '@/components/Photo.tsx';
import { PitchLine } from '@/components/PitchLine.tsx';
import { PlayClip } from '@/components/PlayClip.tsx';
import { ShowRow } from '@/components/ShowRow.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { GENRES } from '@/config/genres.ts';
import { taste } from '@/lib/current.ts';
import { getFacets, getInstruments, getPairs, getPlaylists, getStories, getTechniques, searchClips } from '@/lib/data.ts';
import { euro, eun } from '@/lib/format.ts';
import { getFilms, getShows, getTracks, instrumentSamples, names } from '@/lib/portal.ts';
type P = { params: Promise<{ slug: string }> };
const find = async (p: P) => { const { slug } = await p.params; return (await getInstruments()).find(i => i.slug === slug); };
export async function generateMetadata(p: P): Promise<Metadata> { const i = await find(p); return i ? { title: i.name, description: i.intro } : {}; }
/** 배경까지 꽉 찬 사진. 나머지는 바탕색을 이어 악기가 떠 있게 둔다. */
const COVER = new Set(['gayageum', 'ajaeng', 'yanggeum']);
export default async function Page(p: P) {
  const inst = await find(p); if (!inst) notFound(); const s = inst.slug;
  const [tech, f, lists, pairs, stories, { all, listenOnly }, films, tracks, shows, samples] = await Promise.all([getTechniques(), getFacets(s), getPlaylists({ instrument: s }), getPairs(s), getStories(s), taste(), getFilms({ instrument: s, size: 6 }), getTracks({ instrument: s, size: 8 }), getShows({ instrument: s, size: 4 }), instrumentSamples()]), nm = names(all), key = s === 'haegeum' ? 'haegeum-poster' : inst.photo, cover = COVER.has(s), demo = samples.get(s);
  const reps = (await Promise.all(tech.map(async t => ({ t, n: f.techniques.find(x => x.slug === t.slug)?.n ?? 0, c: (await searchClips({ instrument: s, technique: t.slug, size: 1 })).clips[0] })))).filter(x => x.c), kinds = GENRES.map(g => ({ g, n: f.kinds.filter(k => g.classes.includes(k.name)).reduce((a, k) => a + k.n, 0) })).filter(x => x.n), kin = all.filter(i => i.slug !== s && i.class === inst.class), others = [...kin, ...all.filter(i => i.slug !== s && i.class !== inst.class)].slice(0, 6);
  return <>
    <section className="player-stage" data-cover={cover ? '' : undefined} style={{ '--stage': photo(key).tone } as React.CSSProperties}><div className="ps-copy"><h1>{inst.name}</h1><p>{inst.tagline}</p>{demo ? <PlayClip clip={demo} mode="full" className="btn btn-main">{inst.name} 소리 듣기</PlayClip> : <span className="ps-none">공개할 수 있는 소리를 준비하고 있어요</span>}</div><Photo name={key} className="ps-photo" priority sizes="(min-width: 900px) 55vw, 100vw" /></section>
    <section className="wrap sec lead"><p>{inst.intro}</p></section>
    {films.films.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>{inst.name} 영상</h2>{films.total > films.films.length && <Link className="more" href={`/listen?instrument=${s}`}>{films.total}편 모두 보기</Link>}</div><div className="films">{films.films.map(x => <FilmCard key={x.videoId} film={x} tags={nm.genre(x.genres).slice(0, 2)} />)}</div></section>}
    {lists.length > 0 && <section className="wrap sec"><h2>{euro(inst.name)} 이어 듣기</h2><div className="pls">{lists.slice(0, 3).map(l => <ListCard key={l.slug} list={l} />)}</div></section>}
    {reps.length > 0 && <section className="wrap sec"><h2 className="h-big">표현으로 듣기</h2><ul className="techs">{reps.map(({ t, n, c }) => <li key={t.slug}><div className="tech-play"><PitchLine clip={c} tone="a" mode="segment" /><PlayClip clip={c} mode="context" className="tech-key"><span className="sr">{t.name} 예시 듣기</span></PlayClip></div><Link href={`/sounds?instrument=${s}&technique=${t.slug}`}><b>{t.name}</b><span>{t.short}</span><span className="num">{n}구간</span></Link></li>)}</ul></section>}
    {pairs[0] && <section className="wrap sec sec-split"><div className="sec-head"><h2>{pairs[0].title}</h2><p>{pairs[0].note}</p><Link className="more" href={`/compare?a=${pairs[0].a.id}&b=${pairs[0].b.id}`}>느리게, 반복해서 비교하기</Link></div><PairPlayer a={pairs[0].a} b={pairs[0].b} /></section>}
    {tracks.tracks.length > 0 && <section className="wrap sec sec-split"><div className="sec-head"><h2>곡 전체로 듣기</h2><p>국립국악원 음원을 처음부터 끝까지 듣습니다.</p><ul className="chips">{kinds.map(({ g, n }) => <li key={g.slug}><Link href={`/sounds?view=track&instrument=${s}&genre=${g.slug}`}>{g.name} <span className="num">{n}</span></Link></li>)}</ul></div><ul className="rows">{tracks.tracks.map(c => <SoundRow key={c.id} clip={c} showInstrument={false} />)}</ul></section>}
    {!demo && !films.films.length && <section className="wrap sec"><p className="hint">{eun(inst.name)} 아직 공개할 수 있는 자료가 없어요. 이용조건을 확인하는 대로 이 자리에 올립니다.</p></section>}
    {shows.length > 0 && <section className="wrap sec"><h2>{inst.name} 공연</h2><ul className="gigs">{shows.map(x => <ShowRow key={x.id} show={x} />)}</ul></section>}
    {stories[0] && <section className="feature"><Link href={`/stories/${stories[0].slug}`}><Photo name={stories[0].photo ?? inst.photo} sizes="(min-width: 900px) 58vw, 100vw" decorative /><div><h2>{stories[0].title}</h2><p>{stories[0].dek}</p></div></Link></section>}
    {!listenOnly && <section className="wrap sec"><div className="sec-row"><h2>다른 악기</h2><Link className="more" href="/instruments">악기 모두 보기</Link></div><ul className="insts">{others.map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><Photo name={i.photo} sizes="220px" decorative /><b>{i.name}</b></Link></li>)}</ul></section>}
  </>;
}
