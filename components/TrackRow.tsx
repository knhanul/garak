import type { Playlist, Video } from '@/lib/types.ts';
import { clock } from '@/lib/format.ts';
import type { QItem } from '@/lib/queue.ts';
import { channelName } from '@/lib/video.ts';
import { Thumb } from './Film.tsx';
import { Icon } from './Icon.tsx';
import { AddButton, SaveButton } from './Save.tsx';
import { TrackView } from './TrackView.tsx';
import { YouTubeLink } from './YouTubeLink.tsx';
/** 영상 제목의 머리말, 긴 영문 되풀이, 해시태그만 덜어 낸다. 원제는 title 속성에 남긴다. */
export const shortTitle = (t: string) => t.replace(/^(\s*\[?[^[\]]{0,24}\]\s*)+/, '').replace(/\s*\([ -~‘’]{18,}\)\s*$/, '').replace(/#\S+/g, '').replace(/\s{2,}/g, ' ').trim() || t;
/** 목록에서 지금 열리는 영상만 이어 듣기 순서로 옮긴다. */
export const listItems = (l: Playlist): QItem[] => l.items.filter(v => v.availability === 'ok').map(v => ({ videoId: v.videoId, title: shortTitle(v.title), channel: channelName(v.channel ?? l.channelTitle), note: v.note, duration: v.duration, embeddable: v.embeddable }));
export function TrackRow({ list, v, n }: { list: Playlist; v: Video; n?: number }) {
  const gone = v.availability !== 'ok', name = shortTitle(v.title), by = channelName(v.channel ?? list.channelTitle), items = listItems(list);
  return <li className="track" data-gone={gone ? '' : undefined}>{n !== undefined && <span className="track-n num">{n}</span>}
    {gone ? <span className="track-name"><b>{name || '제목을 확인하지 못한 영상'}</b><span>지금은 볼 수 없는 영상이에요</span></span> : <>
      {v.embeddable === false ? <span className="track-shot"><Thumb id={v.videoId} /></span> : <TrackView items={items} at={Math.max(0, items.findIndex(i => i.videoId === v.videoId))} list={`pl:${list.slug}`} listTitle={list.title} />}
      <YouTubeLink list={list.youtubeId} video={v.videoId} className="track-name"><b title={v.title}>{name}</b><span>{by} {v.duration ? <span className="num">{clock(v.duration)}</span> : null}</span><Icon name="out" size={18} /><span className="sr">YouTube에서 이 곡부터 듣기</span></YouTubeLink></>}
    {!gone && <AddButton items={[{ videoId: v.videoId, title: name, channel: by, duration: v.duration, embeddable: v.embeddable }]} />}<SaveButton kind="video" id={`${list.slug}/${v.videoId}`} label={name} /></li>;
}
