import type { Metadata } from 'next';
import Link from 'next/link';
import { Photo } from '@/components/Photo.tsx';
import { getStories } from '@/lib/data.ts';
export const metadata: Metadata = { title: '국악 이야기', description: '짧게 읽고 바로 들어 보는 국악 이야기입니다.' };
export default async function Page() {
  const [first, ...rest] = await getStories();
  return <><header className="wrap page page-head disc-head"><h1>국악 이야기</h1><p>한 가지 질문으로 시작해 소리로 답합니다. 다 읽기 전에 눌러도 됩니다.</p></header>
    {first ? <section className="feature"><Link href={`/stories/${first.slug}`}><Photo name={first.photo ?? 'pyeonjong'} sizes="(min-width: 900px) 58vw, 100vw" priority decorative /><div><h2>{first.title}</h2><p>{first.dek}</p></div></Link></section> : <div className="wrap empty"><h2>첫 이야기를 준비하고 있어요</h2><Link className="btn btn-main" href="/listen">영상부터 보기</Link></div>}
    {rest.length > 0 && <section className="wrap sec"><ul className="tales">{rest.map(s => <li key={s.slug}><Link href={`/stories/${s.slug}`}><Photo name={s.photo ?? 'pyeonjong'} sizes="(min-width: 900px) 30vw, 40vw" decorative /><div><h2>{s.title}</h2><p>{s.dek}</p></div></Link></li>)}</ul></section>}</>;
}
