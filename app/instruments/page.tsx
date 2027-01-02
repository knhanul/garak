import type { Metadata } from 'next';
import Link from 'next/link';
import { Photo } from '@/components/Photo.tsx';
import { PickInstrument } from '@/components/PickInstrument.tsx';
import { PlayKey } from '@/components/PlayKey.tsx';
import { taste } from '@/lib/current.ts';
import { filmCounts, instrumentSamples } from '@/lib/portal.ts';
export const metadata: Metadata = { title: '악기', description: '국악기 사진과 실제 소리, 영상을 악기마다 모았습니다.' };
const LINE: Record<string, string> = { 현악기: '뜯고, 켜고, 두드리는 줄', 관악기: '숨이 지나가는 대나무와 쇠', 타악기: '가죽과 쇠로 여는 장단' };
export default async function Page() {
  const { all, inst, listenOnly } = await taste(), [play, films] = await Promise.all([instrumentSamples(), filmCounts()]);
  return <div className="wrap page"><header className="page-head"><h1>악기</h1><p>사진을 누르면 그 악기의 영상과 소리로 들어가고, 동그란 단추를 누르면 바로 들립니다.</p></header>
    {Object.keys(LINE).map(c => { const xs = all.filter(i => i.class === c); return xs.length > 0 && <section key={c} className="shelf"><div className="shelf-head"><h2>{c}</h2><p>{LINE[c]}</p></div><ul>{xs.map(i => { const n = films.get(i.slug) ?? 0, clip = play.get(i.slug); return <li key={i.slug}><Link href={`/instruments/${i.slug}`}><Photo name={i.photo} sizes="(min-width: 900px) 22vw, 50vw" decorative /><b>{i.name}</b></Link><div className="insts-line"><span>{i.family}<span className="num shelf-n">{n > 0 && `영상 ${n} `}{i.sounds > 0 && `소리 ${i.sounds.toLocaleString('ko-KR')}`}{!n && !i.sounds && '자료를 준비하고 있어요'}</span></span>{clip && <PlayKey clip={clip} label={`${i.name} 소리`} />}</div></li>; })}</ul></section>; })}
    {!listenOnly && <div className="ask"><div><h2>{inst ? `내 악기는 ${inst.name}` : '연주하는 악기가 있나요?'}</h2><p>고른 악기는 홈의 한 자리와 보관함에만 쓰입니다.</p></div><PickInstrument instruments={all.map(({ slug, name, photo, family }) => ({ slug, name, photo, family }))} current={inst?.slug ?? null}>{inst ? '악기 바꾸기' : '내 악기 고르기'}</PickInstrument></div>}
  </div>;
}
