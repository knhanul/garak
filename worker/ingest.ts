import fs from 'node:fs/promises';
import path from 'node:path';
import { gunzipSync } from 'node:zlib';
import type pg from 'pg';
import { z } from 'zod';
import { q, one, tx } from '../lib/db.ts';
import { instrumentOf, pieceOf, withinDuration } from '../lib/catalog.ts';
import { parseCsv } from './csv.ts';
import { assertSpace, inboxPath, nasPath, putAtomic, sha256 } from './files.ts';
import { derive } from './media.ts';
import { clarity, cleanPitch } from '../lib/dsp.ts';
import { fileSource, listZip, readEntry, safeName, type Entry, type Source } from './zip.ts';

const AUDIO_NO = /^AUD-\d{4}-\d{6}$/;
const LIST_URL = 'https://www.data.go.kr/data/15179602/fileData.do';
export const log = (...a: unknown[]) => { if (!process.env.QUIET) console.log(new Date().toISOString().slice(11, 19), ...a); };
type Db = Pick<pg.PoolClient, 'query'>;

const LabelSchema = z.object({
  audioNo: z.string().regex(AUDIO_NO),
  segments: z.array(z.object({ segmentId: z.string().min(1), segmentType: z.string(), startSec: z.number(), endSec: z.number(), gkCode: z.string().nullish(), codeName: z.string().nullish(), reviewStatus: z.string().nullish(), annotationVersion: z.string().nullish() })).default([]),
  emotionCounts: z.array(z.object({ gkCode: z.string(), codeName: z.string(), selectCount: z.number().int(), annotationVersion: z.string().nullish() })).default([]),
  captions: z.array(z.object({ captionId: z.string(), captionType: z.string(), lang: z.string().nullish(), text: z.string(), captionVersion: z.string().nullish() })).default([]),
});
export type Label = z.infer<typeof LabelSchema>;

export interface Meta {
  audioNo: string; title: string; itemTitle?: string; classification?: string; instCode?: string; instName?: string; jangdanCode?: string; jangdanName?: string;
  toriCode?: string; bpm?: string | number; durationSec?: string | number; license?: string; updatedAt?: string; expectedSha256?: string; packageName?: string;
}
const blank = (v: unknown) => v === undefined || v === null || v === '' ? null : v;

/** 메타데이터 한 건을 반영한다. 편집값과 공개 상태는 바꾸지 않는다. */
export async function upsertMeta(db: Db, m: Meta, evidence: { url: string; note: string; by: string }) {
  if (!AUDIO_NO.test(m.audioNo)) throw new Error(`audioNo 형식이 아닙니다: ${m.audioNo}`);
  const kogl1 = m.license === 'KOGL1';
  const name = m.license === 'KOGL1' ? '공공누리 제1유형(출처표시)' : m.license === 'KOGL2' ? '공공누리 제2유형(출처표시, 상업적 이용금지)' : null;
  // 제2유형은 서비스의 상업성 판단이 끝날 때까지 재생을 허용하지 않는다.
  const r = await db.query(`insert into rights(source,external_id,provider,source_url,license_code,license_name,evidence_url,evidence_note,checked_at,checked_by,allow_play,allow_process)
    values('gugak-open',$1,'국립국악원',$2,$3,$4,$5,$6,case when $3::text is null then null else now() end,$7,$8,$8)
    on conflict(source,external_id) do update set
      license_code=case when rights.locked then rights.license_code else coalesce(excluded.license_code,rights.license_code) end, license_name=case when rights.locked then rights.license_name else coalesce(excluded.license_name,rights.license_name) end,
      evidence_url=case when rights.locked then rights.evidence_url else excluded.evidence_url end, evidence_note=case when rights.locked then rights.evidence_note else excluded.evidence_note end,
      checked_at=case when rights.locked then rights.checked_at else coalesce(excluded.checked_at,rights.checked_at) end, checked_by=case when rights.locked then rights.checked_by else excluded.checked_by end,
      allow_play=case when rights.locked or excluded.license_code is null then rights.allow_play else excluded.allow_play end, allow_process=case when rights.locked or excluded.license_code is null then rights.allow_process else excluded.allow_process end
    returning id`, [m.audioNo, LIST_URL, blank(m.license), name, evidence.url, evidence.note, evidence.by, kogl1]);
  const piece = pieceOf(m.title);
  await db.query(`insert into audio(audio_no,source,external_id,title_raw,piece,item_title,classification,inst_code,inst_name,jangdan_code,jangdan_name,tori_code,bpm,duration,source_updated_at,instrument_slug,right_id,original_sha256,search)
    values($1,'gugak-open',$1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)
    on conflict(source,external_id) do update set title_raw=excluded.title_raw,piece=excluded.piece,item_title=coalesce(excluded.item_title,audio.item_title),classification=coalesce(excluded.classification,audio.classification),
      inst_code=coalesce(excluded.inst_code,audio.inst_code),inst_name=coalesce(excluded.inst_name,audio.inst_name),jangdan_code=coalesce(excluded.jangdan_code,audio.jangdan_code),jangdan_name=coalesce(excluded.jangdan_name,audio.jangdan_name),
      tori_code=coalesce(excluded.tori_code,audio.tori_code),bpm=coalesce(excluded.bpm,audio.bpm),duration=coalesce(audio.duration,excluded.duration),source_updated_at=coalesce(excluded.source_updated_at,audio.source_updated_at),
      instrument_slug=coalesce(audio.instrument_slug,excluded.instrument_slug),right_id=excluded.right_id,original_sha256=coalesce(excluded.original_sha256,audio.original_sha256),search=excluded.search,updated_at=now()`,
    [m.audioNo, m.title, piece, blank(m.itemTitle), blank(m.classification), blank(m.instCode), blank(m.instName), blank(m.jangdanCode), blank(m.jangdanName), blank(m.toriCode), blank(m.bpm), blank(m.durationSec),
      blank(m.updatedAt), instrumentOf(m.instCode), r.rows[0].id, blank(m.expectedSha256), [m.title, piece, m.instName, m.jangdanName, m.classification].filter(Boolean).join(' ').toLowerCase()]);
}

/** 국립국악원이 공개한 전체 목록 CSV. 인증키 없이 전체 메타데이터와 건별 이용조건을 얻는다. */
export async function importList(file: string, by = '수집 작업자') {
  const raw = await fs.readFile(file); const rows = parseCsv((file.endsWith('.gz') ? gunzipSync(raw) : raw).toString('utf8')) as unknown as Meta[]; let bad = 0;
  for (let i = 0; i < rows.length; i += 500) await tx(async c => {
    for (const r of rows.slice(i, i + 500)) {
      if (!AUDIO_NO.test(r.audioNo)) { bad++; continue; }
      await upsertMeta(c, r, { url: LIST_URL, note: `AI국악음원_목록의 이용허락 항목 ${r.license || '없음'}`, by });
    }
  });
  await q(`insert into ingest_state(source,last_total) values('gugak-list',$1) on conflict(source) do update set last_total=$1,updated_at=now()`, [rows.length]);
  return { total: rows.length, rejected: bad };
}

/** 라벨 JSON 반영. 원문은 보존하고, 길이를 넘거나 뒤집힌 구간은 검토 대기로 둔다. */
export async function applyLabel(json: unknown) {
  const l = LabelSchema.parse(json);
  return tx(async c => {
    const a = (await c.query('select duration from audio where audio_no=$1 for update', [l.audioNo])).rows[0];
    if (!a) throw new Error(`목록에 없는 음원입니다: ${l.audioNo}`);
    for (const s of l.segments) {
      const why = withinDuration({ start: s.startSec, end: s.endSec }, a.duration) ?? (s.reviewStatus && s.reviewStatus !== 'approved' ? '원본 검수가 끝나지 않음' : null);
      await c.query(`insert into segments(segment_id,audio_no,segment_type,gk_code,code_name,start_sec,end_sec,review_status,annotation_version,state,state_reason) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        on conflict(segment_id) do update set start_sec=excluded.start_sec,end_sec=excluded.end_sec,gk_code=excluded.gk_code,code_name=excluded.code_name,review_status=excluded.review_status,annotation_version=excluded.annotation_version,state=excluded.state,state_reason=excluded.state_reason,updated_at=now()
        where segments.audio_no=excluded.audio_no`, [s.segmentId, l.audioNo, s.segmentType, s.gkCode, s.codeName, s.startSec, s.endSec, s.reviewStatus, s.annotationVersion, why ? 'review' : 'ok', why]);
    }
    // 새 판본에서 사라진 구간은 지우지 않고 숨긴다. 저장한 링크와 편집값을 지킨다.
    await c.query(`update segments set state='missing',state_reason='최신 라벨에 없음' where audio_no=$1 and not(segment_id=any($2))`, [l.audioNo, l.segments.map(s => s.segmentId)]);
    await c.query('delete from captions where audio_no=$1', [l.audioNo]);
    for (const x of l.captions) await c.query('insert into captions values($1,$2,$3,$4,$5,$6)', [x.captionId, l.audioNo, x.captionType, x.lang, x.text, x.captionVersion]);
    await c.query('delete from audio_emotions where audio_no=$1', [l.audioNo]);
    for (const e of l.emotionCounts) await c.query('insert into audio_emotions values($1,$2,$3,$4,$5) on conflict do nothing', [l.audioNo, e.gkCode, e.codeName, e.selectCount, e.annotationVersion]);
    await c.query(`update audio set caption_raw=$2,updated_at=now() where audio_no=$1`, [l.audioNo, l.captions.find(x => x.captionType === 'CAPTION')?.text ?? null]);
    return l;
  });
}

const addFile = (no: string, kind: string, f: { path: string; sha256: string; size: number }, mime: string, off: number | null = null) =>
  q(`insert into audio_files(audio_no,kind,path,sha256,size,mime,offset_ms) values($1,$2,$3,$4,$5,$6,$7) on conflict(audio_no,kind) do update set path=$3,sha256=$4,size=$5,mime=$6,offset_ms=$7,created_at=now()`, [no, kind, f.path, f.sha256, f.size, mime, off]);

const enqueue = (no: string) => q(`insert into jobs(kind,key) select 'derive',a.audio_no||':'||left(f.sha256,12) from audio a join audio_files f on f.audio_no=a.audio_no and f.kind='original' join rights r on r.id=a.right_id where a.audio_no=$1 and r.allow_process on conflict(kind,key) do nothing`, [no]);

export async function storeOriginal(audioNo: string, wav: Buffer, label?: Buffer, expected?: string) {
  const a = await one('select original_sha256 from audio where audio_no=$1', [audioNo]);
  if (!a) throw new Error(`목록에 없는 음원입니다: ${audioNo}`);
  if (wav.toString('latin1', 0, 4) !== 'RIFF' || wav.toString('latin1', 8, 12) !== 'WAVE') throw new Error('WAV 파일이 아닙니다');
  const h = sha256(wav), want = expected ?? a.original_sha256; if (want && want !== h) throw new Error('원본 해시가 목록과 다릅니다');
  const same = await one(`select 1 from audio_files where audio_no=$1 and kind='original' and sha256=$2`, [audioNo, h]);
  if (!same) {
    await assertSpace(wav.length * 2);
    await addFile(audioNo, 'original', await putAtomic(`original/audio/${audioNo}.wav`, wav), 'audio/wav');
    await q(`update audio set original_sha256=$2,original_size=$3,media_state=case when media_state='ready' then 'ready' else 'original' end,updated_at=now() where audio_no=$1`, [audioNo, h, wav.length]);
  }
  if (label) await addFile(audioNo, 'label', await putAtomic(`original/json/${audioNo}.json`, label), 'application/json');
  // 가공이 허용된 자료만 변환한다. 나중에 허용하면 관리 화면이 대기열에 넣는다.
  await enqueue(audioNo);
  return !same;
}

export interface PackageOptions { only?: (no: string) => boolean; limit?: number; labelsOnly?: boolean; concurrency?: number; onProgress?: (n: number) => void }
/** ZIP 한 묶음에서 필요한 항목만 반입한다. 이미 받은 항목은 건너뛰므로 끊긴 뒤 다시 실행하면 이어진다. */
export async function ingestPackage(src: Source, opt: PackageOptions = {}) {
  const map = new Map<string, Entry>(); for (const e of await listZip(src)) if (!e.name.endsWith('/')) map.set(safeName(e.name), e);
  const have = new Set((await q(`select audio_no from audio_files where kind='original'`)).map(r => r.audio_no));
  let nos = [...map.keys()].filter(n => n.endsWith('.json') && AUDIO_NO.test(n.slice(0, -5))).map(n => n.slice(0, -5)).filter(n => opt.only?.(n) ?? true);
  if (opt.limit) nos = nos.slice(0, opt.limit);
  // 전체 목록 CSV의 해시는 정제 전 파일 기준이라 묶음의 WAV와 다르다. 대조는 묶음 안 manifest.csv로 한다.
  const mf = map.get('manifest.csv'); if (!mf) throw new Error('묶음에 manifest.csv가 없습니다');
  const expected = new Map(parseCsv((await readEntry(src, mf, 50 << 20)).toString('utf8')).map(r => [r.assetNo, r.sha256]));
  const labelHave = new Set((await q(`select audio_no from audio_files where kind='label'`)).map(r => r.audio_no));
  const res = { seen: nos.length, stored: 0, labeled: 0, failed: [] as { no: string; error: string }[] }; let i = 0;
  const work = async () => {
    for (let no; (no = nos[i++]);) try {
      const lb = await readEntry(src, map.get(`${no}.json`)!, 5 << 20); await applyLabel(JSON.parse(lb.toString('utf8'))); res.labeled++;
      const w = map.get(`${no}.wav`);
      if (!opt.labelsOnly && w && !have.has(no) && await storeOriginal(no, await readEntry(src, w), lb, expected.get(no))) res.stored++;
      // 원본만 저장된 채 끊겼으면 빠진 라벨 사본과 변환 대기열을 채운다.
      else if (!opt.labelsOnly && have.has(no) && !labelHave.has(no)) { await assertSpace(lb.length); await addFile(no, 'label', await putAtomic(`original/json/${no}.json`, lb), 'application/json'); await enqueue(no); }
      opt.onProgress?.(res.labeled);
    } catch (e) { res.failed.push({ no, error: (e as Error).message }); }
  };
  await Promise.all(Array.from({ length: opt.concurrency ?? 1 }, work));
  return res;
}

/** manifest.csv, *.json, *.wav 를 담은 폴더(운영자가 따로 올린 자료)를 반입한다. */
export async function ingestFolder(dir: string, by: string) {
  const files = new Set(await fs.readdir(dir)); const res = { stored: 0, labeled: 0, failed: [] as { no: string; error: string }[] };
  if (files.has('manifest.csv')) for (const r of parseCsv(await fs.readFile(path.join(dir, 'manifest.csv'), 'utf8'))) {
    const no = r.assetNo || r.audioNo; if (!AUDIO_NO.test(no ?? '')) continue;
    await tx(c => upsertMeta(c, { ...(r as unknown as Meta), audioNo: no, expectedSha256: r.sha256 }, { url: LIST_URL, note: '운영자 반입 목록. 이용조건은 개별 확인 필요', by }));
  }
  for (const n of files) if (n.endsWith('.json')) {
    const no = n.slice(0, -5); if (!AUDIO_NO.test(no)) continue;
    try {
      const lb = await fs.readFile(path.join(dir, n)); const l = JSON.parse(lb.toString('utf8'));
      if (l.audioNo !== no) throw new Error('파일 이름과 audioNo가 다릅니다');
      await applyLabel(l); res.labeled++;
      if (files.has(`${no}.wav`) && await storeOriginal(no, await fs.readFile(path.join(dir, `${no}.wav`)), lb)) res.stored++;
    } catch (e) { res.failed.push({ no, error: (e as Error).message }); }
  }
  for (const n of files) if (n.endsWith('.wav') && AUDIO_NO.test(n.slice(0, -4)) && !files.has(`${n.slice(0, -4)}.json`)) {
    const no = n.slice(0, -4); try { if (await storeOriginal(no, await fs.readFile(path.join(dir, n)))) res.stored++; } catch (e) { res.failed.push({ no, error: (e as Error).message }); }
  }
  return res;
}
/** 관리 화면에서 올린 묶음. 라벨 ZIP을 먼저 풀지 않고 읽어 반영한 뒤, 같은 이름의 WAV를 잇는다. */
async function importBatch(key: string, payload: unknown) {
  const dir = inboxPath(key), by = (payload as { by?: string }).by ?? '운영자'; const names = new Set(await fs.readdir(dir));
  const first = names.has('manifest.csv') ? await ingestFolder(dir, by) : null; let labels = null;
  if (names.has('json.zip')) { const src = await fileSource(path.join(dir, 'json.zip')); try { labels = await ingestPackage(src, { labelsOnly: true }); } finally { await src.close?.(); } }
  const res = first ?? await ingestFolder(dir, by), failed = [...res.failed, ...(labels?.failed ?? [])];
  await q(`insert into audit_log(actor,action,target,detail) values($1,'import',$2,$3)`, [by, key, JSON.stringify({ stored: res.stored, labeled: res.labeled + (labels?.labeled ?? 0), failed: failed.length, first: failed.slice(0, 20) })]);
  await fs.rm(dir, { recursive: true, force: true });
}

async function deriveOne(key: string) {
  const no = key.split(':')[0]; const a = await one(`select a.duration,a.media_version,a.classification,f.path,f.sha256,r.allow_process from audio a join audio_files f on f.audio_no=a.audio_no and f.kind='original' join rights r on r.id=a.right_id where a.audio_no=$1`, [no]);
  if (!a) throw new Error('원본이 없습니다');
  if (!a.allow_process) throw new Error('가공 허용이 확인되지 않은 자료입니다');
  await assertSpace(20 << 20);
  const d = await derive(nasPath(a.path)); const v = a.sha256.slice(0, 10);
  await addFile(no, 'opus', await putAtomic(`web/audio/${no}.${v}.ogg`, d.opus), 'audio/ogg', d.offset.opus);
  await addFile(no, 'aac', await putAtomic(`web/audio/${no}.${v}.m4a`, d.aac), 'audio/mp4', d.offset.aac);
  await addFile(no, 'analysis', await putAtomic(`analysis/waveform/${no}.${v}.json`, d.analysis), 'application/json');
  await gradeSegments(no, JSON.parse(d.analysis.toString('utf8')));
  await q(`update audio set media_state='ready',duration=$2,media_version=media_version+1,updated_at=now() where audio_no=$1`, [no, d.duration]);
  await q(`update rights set processing_log='재생용 Opus·AAC 변환, 파형·음높이 요약 생성. 길이와 음높이는 바꾸지 않음' where source='gugak-open' and external_id=$1`, [no]);
  for (const s of await q('select segment_id,start_sec,end_sec from segments where audio_no=$1 and state=$2', [no, 'ok'])) {
    const why = withinDuration({ start: s.start_sec, end: s.end_sec }, d.duration);
    if (why) await q(`update segments set state='review',state_reason=$2 where segment_id=$1`, [s.segment_id, why]);
  }
}
async function gradeSegments(no: string, a: { pitch: (number | null)[] | null; pitchHop: number }) {
  for (const s of await q('select segment_id,coalesce(start_edit,start_sec) as s,coalesce(end_edit,end_sec) as e from segments where audio_no=$1', [no])) await q('update segments set clarity=$2 where segment_id=$1', [s.segment_id, clarity(a.pitch, a.pitchHop, s.s, s.e)]);
}
/** 저장된 음높이 요약만 새 규칙으로 다시 다듬는다. 소리 파일은 건드리지 않는다. */
export async function regrade() {
  let n = 0;
  for (const f of await q(`select audio_no,path from audio_files where kind='analysis'`)) {
    const a = JSON.parse(await fs.readFile(nasPath(f.path), 'utf8')); if (a.v !== 2 && a.pitch) { a.pitch = cleanPitch(a.pitch); a.v = 2; const b = Buffer.from(JSON.stringify(a)); await addFile(f.audio_no, 'analysis', await putAtomic(f.path.replace(/(\.v\d+)?\.json$/, '.v2.json'), b), 'application/json'); await q('update audio set media_version=media_version+1 where audio_no=$1', [f.audio_no]); }
    await gradeSegments(f.audio_no, a); n++;
  }
  return { graded: n };
}
const handlers: Record<string, (key: string, payload: unknown) => Promise<void>> = { derive: deriveOne, import: importBatch };

/** 대기열을 처리한다. 실패는 지수 간격으로 다시 시도하고 다섯 번 실패하면 격리한다. */
export async function runJobs(concurrency = Number(process.env.WORKER_CONCURRENCY ?? 1), max = Infinity) {
  await q(`update jobs set state='queued' where state='running' and updated_at < now() - interval '10 minutes'`);
  let n = 0, failed = 0;
  const loop = async () => {
    while (n < max) {
      const j = await one(`update jobs set state='running',attempts=attempts+1,updated_at=now() where id=(select id from jobs where state in('queued','failed') and next_at<=now() and kind=any($1) order by next_at,id for update skip locked limit 1) returning *`, [Object.keys(handlers)]);
      if (!j) return; n++;
      try { await handlers[j.kind](j.key, j.payload); await q(`update jobs set state='done',error=null,updated_at=now() where id=$1`, [j.id]); }
      catch (e) {
        failed++; const dead = j.attempts >= 5;
        await q(`update jobs set state=$2,error=$3,next_at=now()+make_interval(mins=>(2^$4)::int),updated_at=now() where id=$1`, [j.id, dead ? 'quarantined' : 'failed', (e as Error).message, j.attempts]);
        if (dead && j.kind === 'derive') await q(`update audio set media_state='failed' where audio_no=$1 and media_state<>'ready'`, [j.key.split(':')[0]]);
      }
    }
  };
  await Promise.all(Array.from({ length: concurrency }, loop));
  return { processed: n, failed };
}
