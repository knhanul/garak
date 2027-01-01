'use client';
import Link from 'next/link';
import { player, usePlayer } from '@/lib/player.ts';
import type { Clip } from '@/lib/types.ts';
import { sec } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { PitchLine } from './PitchLine.tsx';
import { SaveButton } from './Save.tsx';
/** 소리 한 줄. 왼쪽을 누르면 바로 들리고, 이름을 누르면 깊게 듣는 화면으로 간다. */
export function SoundRow({ clip: c, reason, showInstrument = true, action }: { clip: Clip; reason?: string; showInstrument?: boolean; action?: React.ReactNode }) {
  const st = usePlayer(), mine = st.clip?.id === c.id && st.status !== 'idle', s = mine ? st.status : 'idle';
  return <li className="row" data-status={s} onPointerEnter={e => { if (e.pointerType === 'mouse') player.warm(c); }}>
    <button type="button" className="row-key" onPointerDown={() => player.warm(c)} aria-label={`${c.instrumentName} ${c.title} ${c.techniqueName} ${s === 'playing' ? '멈추기' : '이 구간 듣기'}`} onClick={() => s === 'playing' ? player.pause() : void player.play(c, { mode: 'context', loop: false, rate: 1 })}><Icon name={s === 'playing' ? 'pause' : 'play'} size={20} /></button>
    <Link href={`/sounds/${c.audioNo}?seg=${c.id}`} className="row-name"><b>{c.title}</b><span>{showInstrument && `${c.instrumentName} `}{c.techniqueName} <span className="num">{sec(c.end - c.start)}</span></span>{s === 'error' ? <em role="alert">아직 불러오지 못했어요. 다시 눌러 주세요</em> : reason && <em>{reason}</em>}</Link>
    <PitchLine clip={c} tone="ink" near className="row-line" />
    {action ?? <SaveButton kind="sound" id={c.id} label={`${c.title} ${c.techniqueName}`} />}
  </li>;
}
