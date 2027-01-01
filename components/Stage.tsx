'use client';
import { usePlayer } from '@/lib/player.ts';
import type { Inst } from './Shell.tsx';
import { Photo, photo } from './Photo.tsx';
const COVER = new Set(['gayageum', 'ajaeng']);
/** 포스터 면. 사진 바탕색을 면 전체로 이어 붙여 악기가 화면 밖까지 걸쳐 보이게 한다. */
export function Stage({ inst, children }: { inst: Inst; children: React.ReactNode }) {
  const st = usePlayer(), key = inst.slug === 'haegeum' ? 'haegeum-poster' : inst.photo, cover = COVER.has(inst.slug);
  return <section className="stage" data-inst={inst.slug} data-cover={cover ? '' : undefined} data-sound={st.status === 'playing' ? '' : undefined} style={{ '--stage': cover ? '#111626' : photo(key).tone } as React.CSSProperties}>
    <Photo name={key} className="stage-photo" priority sizes="(min-width: 900px) 60vw, 130vw" /><div className="stage-copy">{children}</div></section>;
}
