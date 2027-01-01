import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import { FilterBar } from '@/components/FilterBar.tsx';
import { Icon } from '@/components/Icon.tsx';
import { breakTitle } from '@/components/breakTitle.tsx';
import { SaveButton } from '@/components/Save.tsx';
import { Photo } from '@/components/Photo.tsx';
import { shortTitle } from '@/components/TrackRow.tsx';
import { YouTubeLink } from '@/components/YouTubeLink.tsx';
import { getInstruments, getPlaylists } from '@/lib/data.ts';
export const metadata: Metadata = { title: '음악 듣기', description: '악기와 장르로 고른 YouTube 재생목록을 통째로 이어 듣습니다.' };
/** 해금 목록이 이어질 때 같은 사진이 반복되지 않게 다른 부분을 보여 준다. */
const FACES = ['haegeum-strings', 'haegeum-pegs', 'haegeum-poster', 'haegeum'];
const face = (slug: string | undefined, i: number) => !slug || slug === 'haegeum' ? FACES[i % FACES.length] : slug;
export default async function Page({ searchParams }: { searchParams: Promise<{ [k: string]: string | string[] | undefined }> }) {
  const sp = await searchParams, g = (k: string) => typeof sp[k] === 'string' ? sp[k] as string : undefined;
  const [all, lists, insts] = await Promise.all([getPlaylists(), getPlaylists({ instrument: g('instrument'), genre: g('genre'), mood: g('mood') }), getInstruments()]);
  const uniq = (xs: string[]) => [...new Set(xs)], name = (s: string) => insts.find(i => i.slug === s)?.name ?? s;
  return <div className="wrap page"><header className="page-head"><h1>한 번 눌러 끝까지 듣기</h1><p>누르면 YouTube에서 재생목록 전체가 열립니다. 돌아오면 이 자리에서 이어집니다.</p></header>
    <Suspense><FilterBar total={lists.length} unit="개 목록" groups={[
      { key: 'instrument', label: '악기', options: insts.filter(i => i.playlists > 0).map(i => ({ value: i.slug, label: i.name })) },
      { key: 'genre', label: '장르', options: uniq(all.flatMap(l => l.genres)).map(v => ({ value: v, label: v })) },
      { key: 'mood', label: '분위기', options: uniq(all.flatMap(l => l.moods)).map(v => ({ value: v, label: v })) }]} /></Suspense>
    {lists.length ? <ul className="shows">{lists.map((l, i) => <li key={l.slug} className="show"><Photo name={face(l.instruments[0], i)} sizes="(min-width:1000px) 30vw, 100vw" decorative priority={i === 0} className="show-photo" /><div className="show-main"><h2><Link href={`/listen/${l.slug}`}>{breakTitle(l.title)}</Link></h2><p>{l.blurb}</p><p className="show-by">{l.instruments.map(name).join(', ')}{l.itemCount ? <span className="num"> {l.itemCount}곡</span> : null}</p>
      <div className="show-act"><YouTubeLink list={l.youtubeId} className="btn btn-main"><Icon name="play" />전체 듣기</YouTubeLink><SaveButton kind="playlist" id={l.slug} label={l.title} /></div></div>
      <ol className="show-tracks">{l.items.filter(i => i.featured && i.availability === 'ok').slice(0, 4).map(v => <li key={v.videoId}>{shortTitle(v.title)}</li>)}</ol></li>)}</ul>
      : <div className="empty"><h2>이 조건에 맞는 목록이 아직 없어요</h2><Link className="btn btn-main" href="/listen">모든 목록 보기</Link></div>}
  </div>;
}
