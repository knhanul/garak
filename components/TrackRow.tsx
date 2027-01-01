import type { Playlist, Video } from '@/lib/types.ts';
import { clock } from '@/lib/format.ts';
import { channelName } from '@/lib/video.ts';
import { Thumb } from './Film.tsx';
import { Icon } from './Icon.tsx';
import { SaveButton } from './Save.tsx';
import { TrackView } from './TrackView.tsx';
import { YouTubeLink } from './YouTubeLink.tsx';
/** 영상 제목의 머리말, 긴 영문 되풀이, 해시태그만 덜어 낸다. 원제는 title 속성에 남긴다. */
export const shortTitle = (t: string) => t.replace(/^(\s*\[?[^[\]]{0,24}\]\s*)+/, '').replace(/\s*\([ -~‘’]{18,}\)\s*$/, '').replace(/#\S+/g, '').replace(/\s{2,}/g, ' ').trim() || t;
export function TrackRow({ list, v, n }: { list: Playlist; v: Video; n?: number }) {
  const gone = v.availability !== 'ok', name = shortTitle(v.title), by = channelName(v.channel ?? list.channelTitle);
  return <li className="track" data-gone={gone ? '' : undefined}>{n !== undefined && <span className="track-n num">{n}</span>}
    {gone ? <span className="track-name"><b>{name || '제목을 확인하지 못한 영상'}</b><span>지금은 볼 수 없는 영상이에요</span></span> : <>
      {v.embeddable === false ? <span className="track-shot"><Thumb id={v.videoId} /></span> : <TrackView videoId={v.videoId} title={name} channel={by} list={list.youtubeId} listTitle={list.title} />}
      <YouTubeLink list={list.youtubeId} video={v.videoId} className="track-name"><b title={v.title}>{name}</b><span>{by} {v.duration ? <span className="num">{clock(v.duration)}</span> : null}</span><Icon name="out" size={18} /><span className="sr">YouTube에서 이 곡부터 듣기</span></YouTubeLink></>}
    <SaveButton kind="video" id={`${list.slug}/${v.videoId}`} label={name} /></li>;
}
