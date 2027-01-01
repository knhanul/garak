import { env } from '../lib/env.ts';
import { one, q, tx } from '../lib/db.ts';
import { log, upsertMeta, type Meta } from './ingest.ts';

/** 국립국악원 국악 음원 데이터 조회 API. 키가 없으면 아무것도 부르지 않는다. */
type Raw = Record<string, unknown>;
const pick = (r: Raw, ...ks: string[]) => { for (const k of ks) { const v = r[k]; if (v !== undefined && v !== null && v !== '') return String(v); } return undefined; };
/** 목록 응답의 항목을 전체 목록 CSV와 같은 모양으로 맞춘다. 이름이 다르게 올 수 있는 항목은 후보를 모두 본다. */
export function toMeta(r: Raw): Meta {
  return { audioNo: pick(r, 'audioNo') ?? '', title: pick(r, 'title') ?? '', itemTitle: pick(r, 'itemTitle'), classification: pick(r, 'classificationName', 'classification'), instCode: pick(r, 'instCode', 'instrumentCode'), instName: pick(r, 'instName', 'instrumentName'),
    jangdanCode: pick(r, 'jangdanCode'), jangdanName: pick(r, 'jangdanName'), toriCode: pick(r, 'toriCode'), bpm: pick(r, 'bpm'), durationSec: pick(r, 'durationSec', 'duration'), license: pick(r, 'license', 'licenseCode'), updatedAt: pick(r, 'updatedAt') };
}
async function get(op: string, params: Record<string, string>) {
  const u = new URL(`${env.gugakApiBase}/${op}`); for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); u.searchParams.set('type', 'json');
  // 포털은 이미 URL 인코딩된 키와 원래 키를 모두 나눠 준다. 두 번 인코딩하지 않는다.
  const key = /%[0-9A-F]{2}/i.test(env.gugakApiKey) ? decodeURIComponent(env.gugakApiKey) : env.gugakApiKey; u.searchParams.set('serviceKey', key);
  for (let n = 0; ; n++) try {
    const r = await fetch(u, { signal: AbortSignal.timeout(20_000) }); if (!r.ok) throw Object.assign(new Error(`음원 API 응답 ${r.status}`), { fatal: r.status >= 400 && r.status < 500 && r.status !== 429 });
    const j = await r.json() as { response?: Raw } & Raw, b = (j.response ?? j) as { header?: { resultCode?: string; resultMsg?: string }; body?: Raw };
    if (b.header?.resultCode && !/^0+$/.test(String(b.header.resultCode))) throw Object.assign(new Error(`음원 API 오류 ${b.header.resultCode}: ${b.header.resultMsg ?? ''}`), { fatal: true });
    if (!b.body) throw Object.assign(new Error('음원 API 응답 모양이 계약 문서와 다릅니다'), { fatal: true }); return b.body;
  } catch (e) { const x = e as Error & { fatal?: boolean }; if (x.fatal || n >= 4) throw new Error(x.message.replaceAll(key, '***')); await new Promise(f => setTimeout(f, Number(process.env.API_RETRY_MS ?? 1000) * 2 ** n)); }
}
/** 바뀐 음원만 묶음 단위로 받는다. 한 묶음을 반영할 때마다 위치를 적어 두어 끊겨도 그 자리부터 잇는다. */
export async function syncApi(op = process.env.GUGAK_API_LIST_OP ?? 'getAudioList') {
  if (!env.gugakApiKey) throw new Error('GUGAK_API_KEY가 없습니다. 공공데이터포털에서 활용신청 후 서버 환경에만 넣어 주세요');
  const st = await one(`select cursor from ingest_state where source='gugak-api'`), s = (st?.cursor ? JSON.parse(st.cursor) : {}) as { since?: string; cursor?: string; started?: string };
  const started = s.started ?? new Date().toISOString(), save = (o: object, total: number | null) => q(`insert into ingest_state(source,cursor,last_total) values('gugak-api',$1,$2) on conflict(source) do update set cursor=$1,last_total=coalesce($2,ingest_state.last_total),updated_at=now()`, [JSON.stringify(o), total]);
  let cursor = s.cursor, n = 0, rejected = 0, total: number | null = null, page = 1; const seen = new Set<string>();
  for (;;) {
    const b = await get(op, { numOfRows: '100', ...(s.since ? { updatedSince: s.since } : {}), ...(cursor ? { cursor } : { pageNo: String(page) }) });
    const raw = b.items as Raw[] | { item?: Raw[] | Raw } | undefined, rows = Array.isArray(raw) ? raw : raw?.item ? [raw.item].flat() : []; total = Number(b.totalCount ?? NaN) || total;
    await tx(async c => { for (const r of rows) { const m = toMeta(r); if (!/^AUD-\d{4}-\d{6}$/.test(m.audioNo) || !m.title) { rejected++; continue; } await upsertMeta(c, m, { url: 'https://www.data.go.kr/data/15179480/openapi.do', note: `음원 API 목록 조회의 이용허락 ${m.license ?? '없음'}`, by: '수집 작업자' }); n++; } });
    const next = b.nextCursor ? String(b.nextCursor) : undefined; if (next && seen.has(next)) throw new Error('같은 묶음이 되풀이되어 수집을 멈췄습니다'); if (next) seen.add(next);
    if (next) { cursor = next; await save({ since: s.since, cursor, started }, total); } else if (!cursor && rows.length === 100) page++; else break;
    if (n % 1000 === 0) log(`음원 API ${n}건`);
  }
  await save({ since: started.slice(0, 10) }, total); return { updated: n, rejected, total };
}
