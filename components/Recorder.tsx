'use client';
import { useEffect, useRef, useState } from 'react';
import { pitchTrack } from '@/lib/dsp.ts';
import { player } from '@/lib/player.ts';
import { Icon } from './Icon.tsx';
type Take = { url: string; d: string; len: number };
/** 내 연주를 녹음해 선으로 본다. 모든 처리는 기기 안에서 끝나고 올리지 않는다. 점수를 매기지 않는다. */
export function Recorder() {
  const [s, set] = useState<'idle' | 'asking' | 'rec' | 'busy' | 'denied' | 'bad'>('idle'), [take, setTake] = useState<Take | null>(null), rec = useRef<MediaRecorder | null>(null), audio = useRef<HTMLAudioElement>(null), url = useRef('');
  const drop = () => { if (url.current) URL.revokeObjectURL(url.current); url.current = ''; setTake(null); };
  useEffect(() => () => { rec.current?.stream.getTracks().forEach(t => t.stop()); if (url.current) URL.revokeObjectURL(url.current); }, []);
  const start = async () => {
    player.pause(); set('asking'); let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); } catch { set('denied'); return; }
    const chunks: Blob[] = [], m = new MediaRecorder(stream); rec.current = m; m.ondataavailable = e => chunks.push(e.data); const limit = setTimeout(() => m.state === 'recording' && m.stop(), 20_000);
    m.onstop = async () => {
      clearTimeout(limit); stream.getTracks().forEach(t => t.stop()); set('busy'); const blob = new Blob(chunks, { type: m.mimeType });
      try {
        const ctx = new AudioContext(), b = await ctx.decodeAudioData(await blob.arrayBuffer()); void ctx.close(); const p = pitchTrack(b.getChannelData(0), b.sampleRate), v = p.filter((x): x is number => x !== null).sort((x, y) => x - y);
        const mid = v[v.length >> 1] ?? 0; let d = '', pen = false; p.forEach((c, i) => { if (c === null || Math.abs(c - mid) > 1200) { pen = false; return; } d += `${pen ? 'L' : 'M'}${((i / p.length) * 1000).toFixed(1)} ${(50 - ((c - mid) / 700) * 44).toFixed(1)}`; pen = true; });
        drop(); url.current = URL.createObjectURL(blob); setTake({ url: url.current, d, len: b.duration }); set('idle');
      } catch { set('bad'); }
    };
    m.start(); set('rec');
  };
  return <section className="recorder"><h2>내 소리도 나란히</h2><p>최대 20초. 녹음은 이 기기에서만 처리하고 어디에도 올리지 않아요. 점수도 매기지 않습니다.</p>
    {take && <><div className="pitch pitch-ink"><svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="내 연주의 음높이 선"><path d={take.d} vectorEffect="non-scaling-stroke" /></svg></div>{!take.d && <p>음높이를 잴 수 있는 구간이 없었어요. 조용한 곳에서 한 줄만 길게 켜 보세요.</p>}<audio ref={audio} controls src={take.url} onPlay={() => player.pause()} /></>}
    <div className="rec-act"><button type="button" className={`btn ${s === 'rec' ? 'btn-lime' : 'btn-dark'}`} disabled={s === 'asking' || s === 'busy'} onClick={() => s === 'rec' ? rec.current?.stop() : void start()}><Icon name="mic" />{s === 'rec' ? '녹음 마치기' : s === 'busy' ? '듣는 중' : take ? '다시 녹음' : '녹음하기'}</button>{take && <button type="button" className="btn btn-quiet" onClick={drop}>녹음 지우기</button>}</div>
    {s === 'denied' && <p role="alert">마이크를 쓸 수 없어요. 브라우저 설정에서 이 사이트의 마이크를 허용해 주세요.</p>}{s === 'bad' && <p role="alert">녹음을 읽지 못했어요. 한 번 더 녹음해 주세요.</p>}</section>;
}
