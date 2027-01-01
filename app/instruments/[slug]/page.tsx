import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/Icon.tsx';
import { PlayClip } from '@/components/PlayClip.tsx';
import { PairPlayer } from '@/components/PairPlayer.tsx';
import { Photo } from '@/components/Photo.tsx';
import { PitchLine } from '@/components/PitchLine.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { Stage } from '@/components/Stage.tsx';
import { YouTubeLink } from '@/components/YouTubeLink.tsx';
import { getFacets, getInstruments, getPairs, getPlaylists, getStories, getTechniques, searchClips } from '@/lib/data.ts';
import { euro } from '@/lib/format.ts';
type P = { params: Promise<{ slug: string }> };
const find = async (p: P) => { const { slug } = await p.params; return (await getInstruments()).find(i => i.slug === slug); };
export async function generateMetadata(p: P): Promise<Metadata> { const i = await find(p); return i ? { title: i.name, description: i.intro } : {}; }
export default async function Page(p: P) {
  const inst = await find(p); if (!inst) notFound();
  const [tech, f, lists, pairs, stories, all] = await Promise.all([getTechniques(), getFacets(inst.slug), getPlaylists({ instrument: inst.slug }), getPairs(inst.slug), getStories(inst.slug), getInstruments()]);
  const reps = (await Promise.all(tech.map(async t => ({ t, n: f.techniques.find(x => x.slug === t.slug)?.n ?? 0, c: (await searchClips({ instrument: inst.slug, technique: t.slug, size: 1 })).clips[0] })))).filter(x => x.c);
  const rows = (await searchClips({ instrument: inst.slug, size: 8 })).clips;
  return <>
    <Stage inst={inst}><h1 className="stage-name">{inst.name}</h1><p className="stage-sub">{inst.tagline}</p>{rows[0] ? <PlayClip clip={pairs[0]?.a ?? rows[0]} className="btn btn-main stage-go">{inst.name} 소리 듣기</PlayClip> : <span className="stage-go note">이 악기의 소리를 준비하고 있어요</span>}</Stage>
    <section className="wrap sec lead"><p>{inst.intro}</p></section>
    {reps.length > 0 && <section className="wrap sec"><h2 className="h-big">표현으로 찾기</h2><ul className="techs">{reps.map(({ t, n, c }) => <li key={t.slug}><div className="tech-play"><PitchLine clip={c} tone="a" mode="segment" /><PlayClip clip={c} mode="context" className="tech-key"><span className="sr">{t.name} 예시 듣기</span></PlayClip></div><Link href={`/sounds?instrument=${inst.slug}&technique=${t.slug}`}><b>{t.name}</b><span>{t.short}</span><span className="num">{n}구간</span></Link></li>)}</ul></section>}
    {lists.length > 0 && <section className="wrap sec sec-split"><div className="sec-head"><h2>{euro(inst.name)} 이어 듣기</h2><p>YouTube 재생목록 전체가 열립니다.</p></div><ul className="lists">{lists.map(l => <li key={l.slug}><Link href={`/listen/${l.slug}`}><b>{l.title}</b><span>{l.genres.join(', ')}{l.itemCount ? <span className="num"> {l.itemCount}곡</span> : null}</span></Link><YouTubeLink list={l.youtubeId} className="btn btn-line"><Icon name="play" size={18} />전체 듣기</YouTubeLink></li>)}</ul></section>}
    {pairs[0] && <section className="wrap sec sec-split"><div className="sec-head"><h2>{pairs[0].title}</h2><p>{pairs[0].note}</p><Link className="more" href={`/compare?a=${pairs[0].a.id}&b=${pairs[0].b.id}`}>느리게, 반복해서 비교하기</Link></div><PairPlayer a={pairs[0].a} b={pairs[0].b} /></section>}
    {rows.length > 0 && <section className="wrap sec sec-split"><div className="sec-head"><h2>갈래별로 듣기</h2><ul className="chips">{f.kinds.slice(0, 8).map(k => <li key={k.name}><Link href={`/sounds?instrument=${inst.slug}&kind=${encodeURIComponent(k.name)}`}>{k.name.split('>').pop()} <span className="num">{k.n}</span></Link></li>)}</ul></div><ul className="rows">{rows.map(c => <SoundRow key={c.id} clip={c} showInstrument={false} />)}</ul></section>}
    {stories[0] && <section className="feature"><Link href={`/stories/${stories[0].slug}`}><Photo name={stories[0].photo ?? inst.photo} sizes="(min-width: 900px) 58vw, 100vw" decorative /><div><h2>{stories[0].title}</h2><p>{stories[0].dek}</p></div></Link></section>}
    <section className="wrap sec"><h2>다른 악기</h2><ul className="insts">{all.filter(i => i.slug !== inst.slug).map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><Photo name={i.photo} sizes="220px" decorative /><b>{i.name}</b></Link></li>)}</ul></section>
  </>;
}
