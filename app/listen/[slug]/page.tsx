import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Icon } from '@/components/Icon.tsx';
import { FilmCard, Thumb } from '@/components/Film.tsx';
import { SaveButton } from '@/components/Save.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { breakTitle } from '@/components/breakTitle.tsx';
import { EditionPage } from '@/components/EditionPage.tsx';
import { CopyList } from '@/components/CopyList.tsx';
import { listItems, TrackRow } from '@/components/TrackRow.tsx';
import { PlayAll } from '@/components/TrackView.tsx';
import { CopyLink, YouTubeLink } from '@/components/YouTubeLink.tsx';
import { getInstruments, getPlaylist } from '@/lib/data.ts';
import { getEdition } from '@/lib/editions.ts';
import { kst, playlistUrl } from '@/lib/format.ts';
import { getFilms, getTracks, names } from '@/lib/portal.ts';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const { slug } = await params, l = await getEdition(slug) ?? await getPlaylist(slug); return l ? { title: l.title, description: l.blurb } : {}; }
export default async function Page({ params }: P) {
  const { slug } = await params, e = await getEdition(slug); if (e) return <EditionPage e={e} />; const l = await getPlaylist(slug); if (!l) notFound();
  const insts = await getInstruments(), nm = names(insts), ok = l.items.filter(i => i.availability === 'ok'), face = ok.find(i => i.featured) ?? ok[0], whole = l.itemCount !== null && l.itemCount === l.items.length, gone = l.items.length - ok.length;
  const [tracks, near] = await Promise.all([l.instruments.length || l.genreSlugs.length ? getTracks(l.instruments[0] ? { instrument: l.instruments[0], size: 4 } : { genre: l.genreSlugs[0], size: 4 }) : null, l.genreSlugs[0] ? getFilms({ genre: l.genreSlugs[0], not: l.items.map(i => i.videoId), size: 3 }) : null]);
  return <div className="wrap page listen"><div className="listen-side"><header>{face && <Thumb id={face.videoId} size="hq720" sizes="(min-width: 900px) 40vw, 100vw" priority />}<h1>{breakTitle(l.title)}</h1><p>{l.blurb}</p>
    <YouTubeLink list={l.youtubeId} className="btn btn-main listen-go"><Icon name="play" />전체 재생목록 듣기</YouTubeLink>{ok.length > 1 && <PlayAll items={listItems(l)} list={`pl:${l.slug}`} listTitle={l.title} className="btn btn-dark listen-go">여기서 이어 듣기</PlayAll>}<div className="listen-act"><CopyList slug={l.slug} title={l.title} items={listItems(l)} /><SaveButton kind="playlist" id={l.slug} label={l.title} text /><CopyLink url={playlistUrl(l.youtubeId)} /><CopyLink url={`/listen/${l.slug}`} label="이 화면 공유" /></div>
    <p className="hint">YouTube에서 목록 전체가 열립니다. 앱이 열리지 않으면 목록 링크를 복사해 붙여 넣으세요. 화면을 끄고 듣기와 광고는 YouTube 앱과 계정 설정을 따릅니다.</p></header></div>
    <section className="listen-list"><h2>{whole ? `${l.itemCount}편, 목록 순서 그대로` : l.items.length ? '여기서 먼저 볼 수 있는 영상' : '곡 목록'}</h2>{!whole && l.items.length > 0 && <p className="hint">{l.itemCount ? `전체 ${l.itemCount}편 가운데 ${ok.length}편을 확인해 두었습니다.` : `${ok.length}편을 확인해 두었습니다. 목록에는 더 있을 수 있어요.`} 나머지는 전체 재생목록에서 이어집니다.</p>}{gone > 0 && <p className="hint">지금 볼 수 없는 영상 {gone}편은 YouTube가 건너뜁니다.</p>}
      {l.items.length ? <ol className="tracks">{l.items.map((v, i) => <TrackRow key={`${v.videoId}-${i}`} list={l} v={v} n={whole ? v.position + 1 : undefined} />)}</ol> : <p className="hint">곡 정보를 다시 확인하고 있어요. 전체 듣기는 그대로 열립니다.</p>}
      {l.channelTitle && <p className="hint">원본 재생목록 ‘{l.sourceTitle}’, {l.channelUrl ? <a href={l.channelUrl} rel="noopener">{l.channelTitle}</a> : l.channelTitle}. {l.checkedAt && `${kst.date(new Date(l.checkedAt))}에 확인했습니다.`}</p>}</section>
    {near && near.films.length > 0 && <section className="listen-next"><h2>같은 갈래의 다른 영상</h2><div className="films">{near.films.map(f => <FilmCard key={f.videoId} film={f} tags={nm.film(f)} note={false} />)}</div></section>}
    {tracks && tracks.tracks.length > 0 && <section className="listen-next"><h2>국립국악원 음원으로 가까이 듣기</h2><ul className="rows rows-wide">{tracks.tracks.map(c => <SoundRow key={c.id} clip={c} />)}</ul><Link className="more" href="/sounds">소리 탐구로 가기</Link></section>}
  </div>;
}
