import type { Playlist, Video } from '@/lib/types.ts';
import { clock } from '@/lib/format.ts';
import { YouTubeLink } from './YouTubeLink.tsx';
import { SaveButton } from './Save.tsx';
import { Icon } from './Icon.tsx';
/** 영상 제목의 머리말과 해시태그만 덜어 낸다. 원제는 title 속성에 남긴다. */
export const shortTitle = (t: string) => t.replace(/^(\s*\[[^\]]*\]\s*)+/, '').replace(/#\S+/g, '').replace(/\s{2,}/g, ' ').trim() || t;
export function TrackRow({ list, v, n }: { list: Playlist; v: Video; n?: number }) {
  const gone = v.availability !== 'ok';
  return <li className="track" data-gone={gone ? '' : undefined}>{n !== undefined && <span className="track-n num">{n}</span>}
    {gone ? <span className="track-name"><b>{shortTitle(v.title)}</b><span>지금은 볼 수 없는 영상이에요</span></span> : <YouTubeLink list={list.youtubeId} video={v.videoId} className="track-name"><b title={v.title}>{shortTitle(v.title)}</b><span>{v.channel ?? list.channelTitle} {v.duration ? <span className="num">{clock(v.duration)}</span> : null}</span><Icon name="out" size={18} /><span className="sr">YouTube에서 이 곡부터 듣기</span></YouTubeLink>}
    <SaveButton kind="video" id={`${list.slug}/${v.videoId}`} label={shortTitle(v.title)} /></li>;
}
