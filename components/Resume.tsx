'use client';
import { clock } from '@/lib/format.ts';
import { liveItems, useLibrary } from '@/lib/library.ts';
import { tube } from '@/lib/tube.ts';
import { channelName } from '@/lib/video.ts';
import { Thumb } from './Film.tsx';
import { Icon } from './Icon.tsx';
/** 마지막으로 보다 멈춘 영상 하나. 없으면 자리를 차지하지 않는다. */
export function Resume() {
  const { lib, ready } = useLibrary(), h = ready ? lib.history.find(x => !x.deleted && !x.done && x.ref.startsWith('v/')) : null; if (!h) return null;
  const go = () => { const id = h.ref.slice(2), l = h.list?.startsWith('my:') ? lib.lists.find(x => x.id === h.list!.slice(3) && !x.deleted) : null, its = l ? liveItems(l) : [], k = its.findIndex(i => i.videoId === id); if (l && k >= 0) tube.open(its, k, { list: h.list, listTitle: l.title, at: h.at }); else tube.open([{ videoId: id, title: h.label, channel: h.channel }], 0, { at: h.at }); };
  return <button type="button" className="resume-one" onClick={go}><Thumb id={h.ref.slice(2)} /><span><em>{clock(h.at)}부터 이어 듣기</em><b>{h.label}</b><span>{channelName(h.channel)}</span></span><Icon name="play" /></button>;
}
