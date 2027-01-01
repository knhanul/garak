import Link from 'next/link';
import type { Playlist } from '@/lib/types.ts';
import { channelName } from '@/lib/video.ts';
import { Icon } from './Icon.tsx';
import { SaveButton } from './Save.tsx';
import { Thumb } from './Film.tsx';
import { YouTubeLink } from './YouTubeLink.tsx';
/** 재생목록 하나. 앞의 네 편을 그대로 보여 주고, 단추 하나로 전체를 연다. */
export function ListCard({ list: l }: { list: Playlist }) {
  const ok = l.items.filter(i => i.availability === 'ok'), face = [...ok.filter(i => i.featured), ...ok.filter(i => !i.featured)].slice(0, 4);
  return <article className="pl"><Link href={`/listen/${l.slug}`} className="pl-hit">{face.length > 0 && <span className="pl-face" data-n={face.length}>{face.map(v => <Thumb key={v.videoId} id={v.videoId} />)}</span>}<b>{l.title}</b></Link><p>{l.blurb}</p>
    <p className="pl-by">{[channelName(l.channelTitle), l.itemCount ? `${l.itemCount}편` : ''].filter(Boolean).join(', ')}</p>
    <div className="pl-act"><YouTubeLink list={l.youtubeId} className="btn btn-dark"><Icon name="play" />전체 재생목록 듣기</YouTubeLink><SaveButton kind="playlist" id={l.slug} label={l.title} /></div></article>;
}
