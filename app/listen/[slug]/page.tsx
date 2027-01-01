import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/Icon.tsx';
import { Embed } from '@/components/Embed.tsx';
import { Photo } from '@/components/Photo.tsx';
import { SaveButton } from '@/components/Save.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { breakTitle } from '@/components/breakTitle.tsx';
import { TrackRow } from '@/components/TrackRow.tsx';
import { CopyLink, YouTubeLink } from '@/components/YouTubeLink.tsx';
import { getInstruments, getPlaylist, searchClips } from '@/lib/data.ts';
import { playlistUrl } from '@/lib/format.ts';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const l = await getPlaylist((await params).slug); return l ? { title: l.title, description: l.blurb } : {}; }
export default async function Page({ params }: P) {
  const l = await getPlaylist((await params).slug); if (!l) notFound();
  const insts = (await getInstruments()).filter(i => l.instruments.includes(i.slug)), clips = (await Promise.all(insts.slice(0, 4).map(async i => (await searchClips({ instrument: i.slug, size: insts.length > 1 ? 1 : 4 })).clips))).flat(), embed = l.items.find(i => i.embeddable && i.availability === 'ok');
  return <div className="wrap page listen"><div className="listen-side"><Photo name={insts[0]?.photo ?? 'haegeum'} sizes="(min-width: 900px) 38vw, 100vw" priority className="listen-photo" decorative /><header><h1>{breakTitle(l.title)}</h1><p>{l.blurb}</p>
    <YouTubeLink list={l.youtubeId} className="btn btn-main listen-go"><Icon name="play" />YouTube에서 전체 듣기</YouTubeLink><div className="listen-act"><SaveButton kind="playlist" id={l.slug} label={l.title} text /><CopyLink url={playlistUrl(l.youtubeId)} /><CopyLink url={`/listen/${l.slug}`} label="이 화면 공유" /></div>
    <p className="hint">앱이 열리지 않으면 목록 링크를 복사해 YouTube 앱이나 브라우저에 붙여 넣으세요. 화면을 끄고 듣기, 광고 여부는 YouTube 앱과 계정 설정을 따릅니다.</p></header></div>
    <section className="listen-list"><h2>{l.itemCount === l.items.length && l.itemCount ? `${l.itemCount}곡, 목록 순서 그대로` : l.items.length ? '먼저 들을 곡' : '곡 목록'}</h2>{l.items.length ? <ol className="tracks">{l.items.map((v, i) => <TrackRow key={`${v.videoId}-${i}`} list={l} v={v} n={v.position + 1} />)}</ol> : <p className="hint">곡 정보를 다시 확인하고 있어요. 전체 듣기는 그대로 열립니다.</p>}
      {l.channelTitle && <p className="hint">원본 재생목록 ‘{l.sourceTitle}’, {l.channelUrl ? <a href={l.channelUrl} rel="noopener">{l.channelTitle}</a> : l.channelTitle}. {l.checkedAt && `${new Date(l.checkedAt).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })}에 확인했습니다.`}</p>}{embed && <Embed videoId={embed.videoId} list={l.youtubeId} title={embed.title} />}</section>
    {clips.length > 0 && <section className="listen-next"><h2>듣고 왔다면, 이 소리를 가까이서</h2><ul className="rows">{clips.map(c => <SoundRow key={c.id} clip={c} />)}</ul><Link className="more" href="/compare">두 소리 비교하기</Link></section>}
  </div>;
}
