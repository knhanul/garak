import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FilmCard } from '@/components/Film.tsx';
import { ListCard } from '@/components/ListCard.tsx';
import { Photo } from '@/components/Photo.tsx';
import { PlayClip } from '@/components/PlayClip.tsx';
import { ShowRow } from '@/components/ShowRow.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { GENRES } from '@/config/genres.ts';
import { taste } from '@/lib/current.ts';
import { getPlaylists } from '@/lib/data.ts';
import { genreSamples, getFilms, getShows, getTracks, names, soundFacets } from '@/lib/portal.ts';
type P = { params: Promise<{ slug: string }> };
const find = async (p: P) => { const { slug } = await p.params; return GENRES.find(g => g.slug === slug); };
export async function generateMetadata(p: P): Promise<Metadata> { const g = await find(p); return g ? { title: g.name, description: g.intro } : {}; }
export default async function Page(p: P) {
  const g = await find(p); if (!g) notFound();
  const [{ all, listenOnly }, films, lists, tracks, shows, samples, facets] = await Promise.all([taste(), getFilms({ genre: g.slug, size: 7 }), getPlaylists(), getTracks({ genre: g.slug, size: 8 }), getShows({ genre: g.slug, size: 4 }), genreSamples(), soundFacets({ genre: g.slug }, false)]), nm = names(all), clip = samples.get(g.slug), mine = lists.filter(l => l.genreSlugs.includes(g.slug)), k = GENRES.indexOf(g), insts = facets.instruments.flatMap(x => { const i = all.find(y => y.slug === x.value); return i ? [{ i, n: x.n }] : []; });
  return <>
    <header className="wrap page g-head"><div><h1>{g.name}</h1><p className="g-line">{g.line}</p><p>{g.intro}</p></div><div className="g-hear"><p>{g.listen}</p>{clip && <><PlayClip clip={clip} mode="full" className="btn btn-main">지금 들어 보기</PlayClip><p className="hint">{clip.title}, {clip.instrumentName}{clip.jangdan && `, ${clip.jangdan}`}. 국립국악원 음원</p></>}</div></header>
    {films.films.length > 0 && <section className="wrap sec"><div className="sec-row"><h2>{g.name} 영상</h2>{films.total > films.films.length && <Link className="more" href={`/listen?genre=${g.slug}`}>{films.total}편 모두 보기</Link>}</div><div className="films films-lead">{films.films.map((f, i) => <FilmCard key={f.videoId} film={f} tags={nm.inst(f.instruments).slice(0, 3)} big={i === 0} note={i === 0} />)}</div></section>}
    {mine.length > 0 && <section className="wrap sec"><h2>이어서 틀어 두기</h2><div className="pls">{mine.slice(0, 3).map(l => <ListCard key={l.slug} list={l} />)}</div></section>}
    {tracks.tracks.length > 0 && <section className="wrap sec sec-split"><div className="sec-head"><h2>음원으로 가까이 듣기</h2><p>국립국악원이 악기 하나씩 녹음한 음원입니다.{g.slug === 'pansori' || g.slug === 'jeongga' || g.slug === 'minyo' ? ' 노래가 아니라 반주와 선율을 악기로 연주한 소리예요.' : ''}</p>{facets.jangdan.length > 0 && <><h3>장단으로 고르기</h3><ul className="chips">{facets.jangdan.slice(0, 8).map(j => <li key={j.value}><Link href={`/sounds?view=track&genre=${g.slug}&jangdan=${encodeURIComponent(j.value)}`}>{j.value} <span className="num">{j.n}</span></Link></li>)}</ul></>}</div><div><ul className="rows">{tracks.tracks.map(c => <SoundRow key={c.id} clip={c} />)}</ul><Link className="more" href={`/sounds?view=track&genre=${g.slug}`}>소리 {tracks.total.toLocaleString('ko-KR')}개 모두 보기</Link></div></section>}
    {!listenOnly && insts.length > 0 && <section className="wrap sec"><h2>이 갈래에서 들리는 악기</h2><ul className="insts">{insts.slice(0, 6).map(({ i, n }) => <li key={i.slug}><Link href={`/sounds?view=track&genre=${g.slug}&instrument=${i.slug}`}><Photo name={i.photo} sizes="220px" decorative /><b>{i.name}</b><span className="num">소리 {n}</span></Link></li>)}</ul></section>}
    {shows.length > 0 && <section className="wrap sec"><h2>가까운 공연</h2><ul className="gigs">{shows.map(s => <ShowRow key={s.id} show={s} />)}</ul></section>}
    <nav className="wrap sec g-next" aria-label="다른 갈래">{[GENRES[(k + 1) % 8], GENRES[(k + 3) % 8], GENRES[(k + 5) % 8]].map(x => <Link key={x.slug} href={`/genres/${x.slug}`}><b>{x.name}</b><span>{x.line}</span></Link>)}</nav>
  </>;
}
