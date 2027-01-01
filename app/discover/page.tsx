import type { Metadata } from 'next';
import Link from 'next/link';
import { Photo } from '@/components/Photo.tsx';
import { PairPlayer } from '@/components/PairPlayer.tsx';
import { getInstruments, getPairs, getStories } from '@/lib/data.ts';
export const metadata: Metadata = { title: '국악 발견', description: '한 가지 질문과 두 소리로 국악을 넓혀 듣습니다.' };
export default async function Page() {
  const [stories, insts, pairs] = await Promise.all([getStories(), getInstruments(), getPairs()]), [first, ...rest] = stories, seen = new Set<string>(), cross = pairs.filter(p => !seen.has(p.a.instrument) && seen.add(p.a.instrument));
  return <><header className="wrap page page-head disc-head"><h1>질문 하나, 소리 둘</h1><p>읽는 데 1분, 듣는 데 1분. 다 읽기 전에 눌러도 됩니다.</p></header>
    {first && <section className="feature"><Link href={`/stories/${first.slug}`}><Photo name={first.photo ?? 'haegeum'} sizes="(min-width: 900px) 58vw, 100vw" priority decorative /><div><h2>{first.title}</h2><p>{first.dek}</p></div></Link></section>}
    <section className="wrap sec"><ul className="tales">{rest.map(s => <li key={s.slug}><Link href={`/stories/${s.slug}`}><Photo name={s.photo ?? 'haegeum'} sizes="(min-width: 900px) 30vw, 40vw" decorative /><div><h2>{s.title}</h2><p>{s.dek}</p></div></Link></li>)}</ul></section>
    {cross.length > 1 && <section className="wrap sec"><h2 className="h-big">악기를 건너 듣기</h2><div className="cross">{cross.slice(0, 4).map(p => <article key={p.id}><h3>{p.a.instrumentName}, {p.title}</h3><PairPlayer a={p.a} b={p.b} /></article>)}</div></section>}
    <section className="wrap sec"><h2>악기로 들어가기</h2><ul className="insts">{insts.map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><Photo name={i.photo} sizes="220px" decorative /><b>{i.name}</b></Link></li>)}</ul></section></>;
}
