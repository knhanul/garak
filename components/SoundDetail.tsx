'use client';
import Link from 'next/link';
import { useState } from 'react';
import { player, usePlayer, type Mode } from '@/lib/player.ts';
import type { Clip, Sound } from '@/lib/types.ts';
import { clock, sec } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { PitchLine } from './PitchLine.tsx';
import { PlayOptions } from './PlayOptions.tsx';
import { SaveButton } from './Save.tsx';
/** 한 음원을 깊게 듣는 화면. 구간 표시가 없는 음원도 전체 재생은 된다. */
export function SoundDetail({ sound: s, clips, initial, listen }: { sound: Omit<Sound, 'segments'>; clips: Clip[]; initial: string | null; listen: Record<string, string> }) {
  const whole: Clip = { id: s.audioNo, audioNo: s.audioNo, v: s.v, title: s.title, instrument: s.instrument, instrumentName: s.instrumentName, technique: null, techniqueName: '전체', start: 0, end: s.duration, duration: s.duration, jangdan: s.jangdan };
  const [id, pick] = useState(initial), st = usePlayer(), cur = clips.find(c => c.id === id) ?? whole, has = clips.length > 0, mode: Mode = has && id ? (st.mode) : 'full';
  const mine = st.clip?.audioNo === s.audioNo && st.status !== 'idle', on = mine && st.clip?.id === cur.id && (st.status === 'playing' || st.status === 'loading');
  const play = (c: Clip, m: Mode) => { pick(c === whole ? null : c.id); void player.play(c, { mode: m }); };
  return <div className="deep" data-status={mine ? st.status : 'idle'}>
    <div className="deep-map"><PitchLine clip={cur === whole ? whole : cur} mode="full" tone="a" onSeek={t => mine && st.mode === 'full' ? player.seek(t) : void player.play(cur, { mode: 'full', at: t })} className="deep-line" />
      {has && <div className="deep-marks">{clips.map(c => <button key={c.id} type="button" aria-pressed={c.id === id} style={{ left: `${(c.start / s.duration) * 100}%`, width: `max(${((c.end - c.start) / s.duration) * 100}%, 6px)` }} onClick={() => play(c, mode === 'full' ? 'context' : mode)} aria-label={`${clock(c.start)} ${c.techniqueName} 듣기`} />)}</div>}
      <p className="deep-time num"><span>0:00</span><span>{clock(s.duration)}</span></p></div>
    <div className="deep-main"><button type="button" className="btn btn-main" onClick={() => on ? player.pause() : play(cur, mode)}><Icon name={on ? 'pause' : 'play'} />{on ? '멈추기' : cur === whole || mode === 'full' ? '전체 듣기' : '이 구간 듣기'}</button><SaveButton kind={cur === whole ? 'audio' : 'sound'} id={cur.id} label={`${s.title} ${cur === whole ? '' : cur.techniqueName}`.trim()} text />{cur !== whole && <Link className="btn btn-line" href={`/compare?a=${cur.id}`}>다른 소리와 비교</Link>}</div>
    {mine && st.status === 'error' && <p className="fail" role="alert">이 소리를 아직 불러오지 못했어요 <button type="button" className="btn btn-line" onClick={() => player.resume()}>다시 듣기</button><Link className="btn btn-quiet" href={`/sounds?instrument=${s.instrument}`}>다른 소리</Link></p>}
    <PlayOptions segmented={cur !== whole} />
    {has ? <><p className="deep-hint">{cur.technique && listen[cur.technique]}</p><ol className="segs">{clips.map(c => <li key={c.id}><button type="button" aria-pressed={c.id === id} onClick={() => play(c, st.mode === 'full' ? 'context' : st.mode)}><Icon name={mine && st.clip?.id === c.id && st.status === 'playing' ? 'pause' : 'play'} size={18} /><b>{c.techniqueName}</b><span className="num">{clock(c.start)}부터 {sec(c.end - c.start)}</span>{c.id === id && <em>고른 구간</em>}</button></li>)}<li><button type="button" aria-pressed={cur === whole} onClick={() => play(whole, 'full')}><Icon name="play" size={18} /><b>처음부터 끝까지</b><span className="num">{clock(s.duration)}</span></button></li></ol></>
      : <p className="deep-hint">이 음원에는 표시된 시김새가 없어요. 전체를 들으며 직접 찾아보세요.</p>}
  </div>;
}
