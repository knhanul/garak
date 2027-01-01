import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { q } from '../../lib/db.ts';
import { env } from '../../lib/env.ts';
import { importList, ingestFolder, runJobs } from '../../worker/ingest.ts';
import { migrate } from '../../worker/migrate.ts';
import { seed } from '../../worker/seed.ts';
/** 시험용 합성 음원. 실제 국립국악원 음원과 섞이지 않게 번호를 9999년으로 둔다. */
export const RATE = 48_000;
export function tone(sec: number, cents: (t: number) => number, hz = 440): Float32Array { const x = new Float32Array(Math.round(sec * RATE)); let ph = 0; for (let i = 0; i < x.length; i++) { const t = i / RATE; ph += (2 * Math.PI * hz * 2 ** (cents(t) / 1200)) / RATE; x[i] = 0.5 * Math.min(1, t * 50, (sec - t) * 50) * (Math.sin(ph) + 0.3 * Math.sin(2 * ph)); } return x; }
export function wav(x: Float32Array): Buffer { const b = Buffer.alloc(44 + x.length * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + x.length * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(RATE, 24); b.writeUInt32LE(RATE * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(x.length * 2, 40); x.forEach((v, i) => b.writeInt16LE(Math.round(v * 32000), 44 + i * 2)); return b; }
export const no = (n: number) => `AUD-9999-${String(n).padStart(6, '0')}`;
const bend = (a: number, b: number, d: number) => (t: number) => t < a ? 0 : t > b ? d : (d * (t - a)) / (b - a), vib = (a: number, b: number) => (t: number) => t > a && t < b ? 60 * Math.sin(2 * Math.PI * 6 * (t - a)) : 0;
const T = { nong: ['gk:sigim.nong_eum_nonghyeon', '농현/농음'], chu: ['gk:sigim.chuseong', '추성'], toe: ['gk:sigim.toeseong', '퇴성'] } as const;
type Spec = { n: number; title: string; inst: [string, string]; cls: string; license: string; cents: (t: number) => number; segs: [keyof typeof T, number, number][] };
const HG: [string, string] = ['gk:inst.haegeum', '해금'], DG: [string, string] = ['gk:inst.daegeum', '대금'];
export const SPECS: Spec[] = [
  { n: 1, title: '01. 시험 산조 01', inst: HG, cls: '민속악_기악>산조', license: 'KOGL1', cents: bend(2.5, 3.3, 200), segs: [['chu', 2.5, 3.3]] }, { n: 2, title: '02. 시험 정악 01', inst: HG, cls: '정악_기악>풍류', license: 'KOGL1', cents: bend(3, 4, -200), segs: [['toe', 3, 4]] },
  { n: 3, title: '03. 시험 민요 01', inst: HG, cls: '민속악_성악>민요', license: 'KOGL1', cents: vib(2, 3.5), segs: [['nong', 2, 3.5], ['nong', 0, 0.4]] }, { n: 4, title: '04. 시험 풍류 01', inst: HG, cls: '정악_기악>풍류', license: 'KOGL1', cents: vib(2.4, 3.4), segs: [['nong', 2.4, 3.4]] },
  { n: 5, title: '05. 시험 가락 01', inst: DG, cls: '민속악_기악>산조', license: 'KOGL1', cents: bend(2, 3, 200), segs: [['chu', 2, 3]] }, { n: 6, title: '06. 표시 없는 곡 01', inst: HG, cls: '민속악_기악>사물', license: 'KOGL1', cents: () => 0, segs: [] },
  { n: 7, title: '07. 제2유형 곡 01', inst: HG, cls: '정악_기악>풍류', license: 'KOGL2', cents: () => 0, segs: [['nong', 2, 3]] }];
export const seg = (n: number, k = 0) => `SEG-TEST-${n}-${k}`;
export const label = (s: Spec) => ({ audioNo: no(s.n), segments: s.segs.map(([t, a, b], k) => ({ segmentId: seg(s.n, k), segmentType: 'sigimsae', startSec: a, endSec: b, gkCode: T[t][0], codeName: T[t][1], reviewStatus: 'approved', annotationVersion: '1' })), emotionCounts: [{ gkCode: 'gk:emo.calm', codeName: '평온', selectCount: 3 }], captions: [] });
export async function writeFixture(dir: string, specs = SPECS) {
  await fs.mkdir(dir, { recursive: true }); const rows: string[] = [];
  for (const s of specs) { const w = wav(tone(6, s.cents)); await fs.writeFile(path.join(dir, `${no(s.n)}.wav`), w); await fs.writeFile(path.join(dir, `${no(s.n)}.json`), JSON.stringify(label(s))); rows.push([no(s.n), s.title, s.cls, ...s.inst, '6', s.license, createHash('sha256').update(w).digest('hex')].join(',')); }
  const head = 'audioNo,title,classification,instCode,instName,durationSec,license'; await fs.writeFile(path.join(dir, 'list.csv'), [head, ...rows.map(r => r.split(',').slice(0, 7).join(','))].join('\n') + '\n'); return dir;
}
/** 시험 DB만 비운다. 이름이 시험용이 아니면 멈춘다. */
export async function resetDb() { if (!/_(test|e2e)(_\w+)?$/.test(new URL(env.databaseUrl).pathname)) throw new Error('시험용 DB가 아닙니다'); await q('drop schema public cascade'); await q('create schema public'); await migrate(); await seed(); await q('update playlists set checked_at=now()'); await q('update playlist_items set checked_at=now()'); await q('update videos set checked_at=now()'); await q(`update performances set starts_at=now()+(id||' days')::interval`); }
export async function loadFixture(dir: string) {
  await writeFixture(dir); await importList(path.join(dir, 'list.csv'), '시험'); const r = await ingestFolder(dir, '시험'); await runJobs(2);
  await q(`update audio a set publish_state='published' from rights r where r.id=a.right_id and r.allow_play and a.media_state='ready'`);
  await q(`insert into pairs(title,note,instrument_slug,segment_a,segment_b,state) values('올리고 흘리고','두 선이 반대로 휩니다','haegeum',$1,$2,'published')`, [seg(1), seg(2)]); return r;
}
