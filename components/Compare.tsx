'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { player } from '@/lib/player.ts';
import type { Clip, Pair } from '@/lib/types.ts';
import { PairPlayer } from './PairPlayer.tsx';
import { PlayOptions } from './PlayOptions.tsx';
import { Recorder } from './Recorder.tsx';
import { SaveButton } from './Save.tsx';
import { Sheet } from './Sheet.tsx';
import { SoundRow } from './SoundRow.tsx';
import { CopyLink } from './YouTubeLink.tsx';
type N = { slug: string; name: string };
export function Compare({ a: a0, b: b0, title, note, missing, pairs, instruments, techniques }: { a: Clip; b: Clip; title: string; note: string; missing: boolean; pairs: Pair[]; instruments: N[]; techniques: N[] }) {
  const [a, setA] = useState(a0), [b, setB] = useState(b0), [slot, setSlot] = useState<'A' | 'B' | null>(null), same = a.id === a0.id && b.id === b0.id;
  // 한 칸을 바꿔도 반대 칸, 빠르기, 범위는 그대로 둔다. 주소만 조용히 고친다.
  const put = (c: Clip) => { if (slot === 'A') setA(c); else setB(c); const q = new URLSearchParams({ a: slot === 'A' ? c.id : a.id, b: slot === 'B' ? c.id : b.id }); history.replaceState(history.state, '', `/compare?${q}`); setSlot(null); };
  useEffect(() => () => player.pause(), []);
  return <div className="wrap page cmp"><header className="page-head"><h1>{same ? title : a.technique === b.technique ? `${a.techniqueName}, 두 가지` : `${a.techniqueName} 그리고 ${b.techniqueName}`}</h1>{(same || a.technique === a0.technique) && <p>{note}</p>}</header>
    {missing && <p className="fail" role="status">주소에 있던 소리 하나를 지금은 들을 수 없어 비슷한 소리로 바꿨어요.</p>}
    <section className="cmp-deck"><PairPlayer a={a} b={b} controls /><PlayOptions /><p className="hint">색이 깔린 곳이 표시된 구간이고, 선은 음원에서 잰 실제 음높이입니다. 재기 어려운 곳은 비워 두었습니다.</p></section>
    <div className="cmp-act"><button type="button" className="btn btn-line" onClick={() => setSlot('A')}>A 바꾸기</button><button type="button" className="btn btn-line" onClick={() => setSlot('B')}>B 바꾸기</button><CopyLink url={`/compare?a=${a.id}&b=${b.id}`} label="비교 주소 복사" /></div>
    <ul className="cmp-save"><li><SaveButton kind="sound" id={a.id} label={`${a.title} ${a.techniqueName}`} /><Link href={`/sounds/${a.audioNo}?seg=${a.id}`}>A {a.title} 깊게 듣기</Link></li><li><SaveButton kind="sound" id={b.id} label={`${b.title} ${b.techniqueName}`} /><Link href={`/sounds/${b.audioNo}?seg=${b.id}`}>B {b.title} 깊게 듣기</Link></li></ul>
    <Recorder />
    {pairs.length > 0 && <section className="sec-in"><h2>골라 둔 비교</h2><ul className="lists">{pairs.map(p => <li key={p.id}><Link href={`/compare?a=${p.a.id}&b=${p.b.id}`}><b>{p.title}</b><span>{p.a.instrumentName} {p.a.title}, {p.b.title}</span></Link></li>)}</ul></section>}
    <Sheet open={!!slot} onClose={() => setSlot(null)} title={`${slot ?? ''}에 넣을 소리`}>{slot && <Picker instruments={instruments} techniques={techniques} start={slot === 'A' ? a : b} onPick={put} />}</Sheet>
  </div>;
}
export function Picker({ instruments, techniques, start, whole, onPick }: { instruments: N[]; techniques: N[]; start?: Clip; whole?: boolean; onPick: (c: Clip) => void }) {
  const [i, setI] = useState(start?.instrument ?? ''), [t, setT] = useState(start?.technique ?? ''), [q, setQ] = useState(''), [r, set] = useState<{ total: number; clips: Clip[] } | 'error' | null>(null);
  useEffect(() => { const c = new AbortController(), id = setTimeout(() => { fetch(`/api/sounds?${new URLSearchParams({ instrument: i, technique: t, q, ...(whole ? { view: 'track' } : {}) })}`, { signal: c.signal }).then(x => x.json()).then(set).catch(() => { if (!c.signal.aborted) set('error'); }); }, 200); return () => { clearTimeout(id); c.abort(); }; }, [i, t, q, whole]);
  return <div className="picker"><div className="picker-f"><label>악기<select value={i} onChange={e => setI(e.target.value)}><option value="">모두</option>{instruments.map(x => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select></label>{!whole && <label>표현<select value={t} onChange={e => setT(e.target.value)}><option value="">모두</option>{techniques.map(x => <option key={x.slug} value={x.slug}>{x.name}</option>)}</select></label>}<label className="picker-q">곡 이름<input type="search" value={q} onChange={e => setQ(e.target.value)} /></label></div>
    {r === 'error' ? <p role="alert">목록을 불러오지 못했어요. 조건을 바꾸면 다시 시도합니다.</p> : r && r.clips.length === 0 ? <p>맞는 소리가 없어요.</p> : r && <ul className="rows">{r.clips.map(c => <SoundRow key={c.id} clip={c} action={<button type="button" className="btn btn-dark" onClick={() => onPick(c)}>넣기</button>} />)}</ul>}</div>;
}
