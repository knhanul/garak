import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { offsetMs, peaks, pitchTrack } from '../lib/dsp.ts';

const run = (args: string[]) => new Promise<Buffer>((ok, no) => execFile(process.env.FFMPEG ?? 'ffmpeg', ['-hide_banner', '-v', 'error', '-nostdin', ...args],
  { encoding: 'buffer', maxBuffer: 1 << 30 }, (e, out, err) => e ? no(new Error(`ffmpeg: ${err.toString().slice(0, 400) || e.message}`)) : ok(out)));
const RATE = 48_000;
export async function decodeMono(file: string): Promise<Float32Array> {
  const b = await run(['-i', file, '-ac', '1', '-ar', String(RATE), '-f', 'f32le', '-']);
  return new Float32Array(b.buffer, b.byteOffset, b.length >> 2).slice();
}
export interface Derived { duration: number; opus: Buffer; aac: Buffer; analysis: Buffer; offset: { opus: number; aac: number } }
/** 원본 WAV 하나에서 재생본 둘과 파형·음높이 요약을 만든다. 시각이 5ms 넘게 어긋나면 실패로 처리한다. */
export async function derive(wav: string, solo = true): Promise<Derived> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'garak-'));
  try {
    const o = path.join(dir, 'a.ogg'), m = path.join(dir, 'a.m4a');
    await run(['-i', wav, '-map_metadata', '-1', '-vn', '-c:a', 'libopus', '-b:a', '128k', o]);
    await run(['-i', wav, '-map_metadata', '-1', '-vn', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', m]);
    const x = await decodeMono(wav); if (x.length < RATE * 0.05) throw new Error('소리가 너무 짧습니다');
    const offset = { opus: offsetMs(x, await decodeMono(o), RATE), aac: offsetMs(x, await decodeMono(m), RATE) };
    for (const [k, v] of Object.entries(offset)) if (Math.abs(v) > 5) throw new Error(`${k} 파생본이 ${v.toFixed(1)}ms 어긋났습니다`);
    const analysis = { v: 2, duration: x.length / RATE, peakHop: 0.02, peaks: peaks(x, RATE), pitchHop: 0.01, pitch: solo ? pitchTrack(x, RATE) : null };
    return { duration: analysis.duration, opus: await fs.readFile(o), aac: await fs.readFile(m), analysis: Buffer.from(JSON.stringify(analysis)), offset };
  } finally { await fs.rm(dir, { recursive: true, force: true }); }
}
