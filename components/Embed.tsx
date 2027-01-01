'use client';
import { useState } from 'react';
import { player } from '@/lib/player.ts';
/** 보조 재생. 누르기 전에는 YouTube를 불러오지 않고, 공식 플레이어의 조작부를 가리지 않는다. */
export function Embed({ videoId, list, title }: { videoId: string; list: string; title: string }) {
  const [on, set] = useState(false);
  return on ? <div className="embed"><iframe data-youtube src={`https://www.youtube-nocookie.com/embed/${videoId}?list=${encodeURIComponent(list)}&enablejsapi=1&playsinline=1`} title={title} allow="encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div>
    : <button type="button" className="btn btn-line" onClick={() => { player.pause(); set(true); }}>이 화면에서 보기</button>;
}
