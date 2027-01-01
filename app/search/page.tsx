import type { Metadata } from 'next';
import Form from 'next/form';
import Link from 'next/link';
import { Icon } from '@/components/Icon.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { TrackRow } from '@/components/TrackRow.tsx';
import { getInstruments, getPlaylists, getStories, getTechniques, searchClips } from '@/lib/data.ts';
export const metadata: Metadata = { title: '검색', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q, query = (typeof raw === 'string' ? raw : '').trim().slice(0, 60), words = query.toLowerCase().split(/\s+/).filter(Boolean), hit = (...t: (string | null | undefined)[]) => words.every(w => t.join(' ').toLowerCase().includes(w));
  const [insts, techs, lists, stories, r] = await Promise.all([getInstruments(), getTechniques(), getPlaylists(), getStories(), query ? searchClips({ q: query, size: 12 }) : { total: 0, clips: [] }]);
  const I = query ? insts.filter(i => hit(i.name, ...i.aliases)) : [], videos = query ? lists.flatMap(l => l.items.filter(v => v.availability === 'ok' && hit(v.title, v.channel)).map(v => ({ l, v }))) : [], S = query ? stories.filter(s => hit(s.title, s.dek)) : [], L = query ? lists.filter(l => hit(l.title, l.blurb, ...l.genres)) : [], none = query && !I.length && !videos.length && !S.length && !L.length && !r.total;
  return <div className="wrap page"><h1 className="sr">검색</h1><Form action="/search" className="find" role="search"><label className="sr" htmlFor="q">찾을 말</label><input id="q" name="q" type="search" defaultValue={query} placeholder="곡, 악기, 표현" autoComplete="off" enterKeyHint="search" maxLength={60} /><button type="submit" className="btn btn-main"><Icon name="search" />찾기</button></Form>
    {!query && <section className="sec-in"><h2>이렇게 찾아보세요</h2><ul className="chips">{['나는 반딧불', '떠는 음', '깡깡이', '권주가', '산조', '흘러내리는 소리'].map(x => <li key={x}><Link href={`/search?q=${encodeURIComponent(x)}`}>{x}</Link></li>)}</ul></section>}
    {none && <div className="empty"><h2>‘{query}’에 맞는 것이 없어요</h2><p>짧게 줄이거나 악기 이름으로 찾아보세요.</p><ul className="chips">{techs.map(t => <li key={t.slug}><Link href={`/sounds?technique=${t.slug}`}>{t.name}</Link></li>)}</ul></div>}
    {(I.length > 0 || L.length > 0 || S.length > 0) && <section className="sec-in"><h2>바로 가기</h2><ul className="lists">{I.map(i => <li key={i.slug}><Link href={`/instruments/${i.slug}`}><b>{i.name}</b><span>{i.family}</span></Link></li>)}{L.map(l => <li key={l.slug}><Link href={`/listen/${l.slug}`}><b>{l.title}</b><span>재생목록</span></Link></li>)}{S.map(s => <li key={s.slug}><Link href={`/stories/${s.slug}`}><b>{s.title}</b><span>글</span></Link></li>)}</ul></section>}
    {videos.length > 0 && <section className="sec-in"><h2>연주 영상 <span className="num">{videos.length}</span></h2><ol className="tracks">{videos.slice(0, 12).map(({ l, v }) => <TrackRow key={l.slug + v.position} list={l} v={v} />)}</ol></section>}
    {r.total > 0 && <section className="sec-in"><h2>소리 <span className="num">{r.total.toLocaleString('ko-KR')}구간</span></h2><ul className="rows">{r.clips.map(c => <SoundRow key={c.id} clip={c} />)}</ul>{r.total > r.clips.length && <Link className="btn btn-line more-btn" href={`/sounds?q=${encodeURIComponent(query)}`}>소리 모두 보기</Link>}</section>}
  </div>;
}
