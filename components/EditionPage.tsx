import Link from 'next/link';
import { channelsOf, type EditionView } from '@/lib/editions.ts';
import { getPlaylists } from '@/lib/data.ts';
import { clock, kst, playlistUrl } from '@/lib/format.ts';
import { toItem } from '@/lib/queue.ts';
import { channelName } from '@/lib/video.ts';
import { breakTitle } from './breakTitle.tsx';
import { CopyList } from './CopyList.tsx';
import { FilmLink, Thumb } from './Film.tsx';
import { Icon } from './Icon.tsx';
import { ListCard } from './ListCard.tsx';
import { AddButton, SaveButton } from './Save.tsx';
import { PlayAll, TrackView } from './TrackView.tsx';
import { CopyLink, YouTubeLink } from './YouTubeLink.tsx';
/** 누니 국악이 엮은 목록의 안쪽. 공개한 공식 YouTube 목록이 이어져 있을 때만 그 단추를 낸다. */
export async function EditionPage({ e }: { e: EditionView }) {
  const items = e.films.map(toItem), key = `pl:${e.slug}`, sum = e.films.reduce((a, f) => a + (f.duration ?? 0), 0), all = e.films.every(f => f.duration), by = channelsOf(e.films), more = (await getPlaylists()).slice(0, 3);
  return <div className="wrap page listen"><div className="listen-side"><header><Thumb id={e.films[0].videoId} size="hq720" sizes="(min-width: 900px) 40vw, 100vw" priority /><h1>{breakTitle(e.title)}</h1><p>{e.blurb}</p>
    <PlayAll items={items} list={key} listTitle={e.title} className="btn btn-main listen-go">여기서 이어 듣기</PlayAll>{e.official && <YouTubeLink list={e.official} className="btn btn-dark listen-go"><Icon name="out" />YouTube에서 듣기</YouTubeLink>}
    <div className="listen-act"><CopyList slug={e.slug} title={e.title} items={items} /><SaveButton kind="playlist" id={e.slug} label={e.title} text />{e.official && <CopyLink url={playlistUrl(e.official)} />}<CopyLink url={`/listen/${e.slug}`} label="이 화면 공유" /></div>
    <p className="hint">누니 국악이 여러 채널의 공개 영상을 주제로 엮은 목록입니다. 영상은 {by.slice(0, 4).join(', ')}{by.length > 4 && ` 외 ${by.length - 4}곳`}의 것이에요. 내 목록으로 복사하면 이 목록이 바뀌어도 사본은 그대로입니다.</p></header></div>
    <section className="listen-list"><h2>{e.films.length}편{all && sum > 0 && `, ${sum >= 3600 ? `${Math.floor(sum / 3600)}시간 ` : ''}${Math.floor(sum % 3600 / 60)}분`}</h2><ol className="tracks">{e.films.map((f, i) => <li key={f.videoId} className="track"><span className="track-n num">{i + 1}</span><TrackView items={items} at={i} list={key} listTitle={e.title} /><FilmLink id={f.videoId} className="track-name"><b title={f.sourceTitle}>{f.title}</b><span>{channelName(f.channel)} {f.duration ? <span className="num">{clock(f.duration)}</span> : null}</span>{f.reason && <span>{f.reason}</span>}<Icon name="out" size={18} /><span className="sr">YouTube에서 보기</span></FilmLink><AddButton items={[items[i]]} /><SaveButton kind="video" id={`v/${f.videoId}`} label={f.title} /></li>)}</ol><p className="hint">{kst.date(new Date(e.updatedAt))}에 목록을 고쳤습니다.</p></section>
    {more.length > 0 && <section className="listen-next"><div className="sec-row"><h2>다른 채널이 만든 재생목록</h2><Link className="more" href="/listen?view=lists">재생목록 모두 보기</Link></div><div className="pls">{more.map(l => <ListCard key={l.slug} list={l} />)}</div></section>}</div>;
}
