'use client';
import Link from 'next/link';
import { player, usePlayer } from '@/lib/player.ts';
import { clock } from '@/lib/format.ts';
import type { Clip } from '@/lib/types.ts';
import { Icon } from './Icon.tsx';
import { PitchLine } from './PitchLine.tsx';
export interface Dial { slug: string; name: string; line: string; films: number; sounds: number; clip: Clip | null }
/** 갈래 이름을 누르면 그 갈래의 실제 음원이 난다. 나는 동안 그 줄에 음원에서 잰 선이 지나간다. */
export function GenreDial({ items, heading = 'h3' }: { items: Dial[]; heading?: 'h2' | 'h3' }) {
  const st = usePlayer(), H = heading;
  return <ul className="dial">{items.map(g => { const c = g.clip, mine = !!c && st.clip?.id === c.id && st.status !== 'idle', s = mine ? st.status : 'idle', on = s === 'playing' || s === 'loading';
    return <li key={g.slug} data-status={s} onPointerEnter={e => { if (c && e.pointerType === 'mouse') player.warm(c); }}>
      {c ? <button type="button" className="dial-key" aria-label={`${g.name}, ${c.instrumentName} ${c.title} ${on ? '멈추기' : '듣기'}`} onClick={() => on ? player.pause() : void player.play(c, { mode: 'full', loop: false, rate: 1 })}><Icon name={on ? 'pause' : 'play'} size={22} /></button> : <span className="dial-key" aria-hidden="true" />}
      <Link href={`/genres/${g.slug}`} className="dial-name"><H>{g.name}</H><span>{g.line}</span></Link>
      <span className="dial-now">{s === 'error' ? '불러오지 못했어요. 다시 눌러 주세요' : mine && c ? <>{c.title}, {c.instrumentName}{c.jangdan && ` ${c.jangdan}`} <span className="num">{clock(c.duration)}</span></> : <>{g.films > 0 && <span className="num">영상 {g.films}</span>}{g.sounds > 0 && <span className="num">소리 {g.sounds.toLocaleString('ko-KR')}</span>}</>}</span>
      {mine && c && <PitchLine clip={c} mode="full" tone="ink" className="dial-line" />}
    </li>; })}</ul>;
}
