import { env } from './env.ts';
/** 국립국악원 국악 음원 데이터 조회 API(공공데이터포털). 목록 조회만 부른다. */
export type Raw = Record<string, unknown>;
const stop = (m: string) => Object.assign(new Error(m), { fatal: true }), REFUSED = '공공데이터포털이 서비스키를 받아 주지 않았습니다. ‘국악 음원 데이터 조회’를 활용신청한 키인지 확인해 주세요. 막 승인받았다면 한두 시간 뒤에 다시 해 주세요', LOST = '목록 조회의 요청 주소를 찾을 수 없습니다. 활용신청 상세 화면이나 명세서에 적힌 ‘국악 음원 목록 조회’의 주소를 관리 > 연결에 넣어 주세요';
/** 명세서에 적힌 목록 조회 주소. 이 API의 주소만 받고, 붙어 온 키와 쪽 번호는 버린다. */
export function gugakListUrl(s: string): string {
  let u: URL; try { u = new URL(s.trim()); } catch { throw new Error('요청 주소는 https://로 시작하는 전체 주소로 넣어 주세요'); } const base = new URL(env.gugakApiBase); if (u.hostname === base.hostname && u.protocol === 'http:') u.protocol = base.protocol;
  if (u.origin !== base.origin || u.username || !`${u.pathname}/`.startsWith(`${base.pathname}/`)) throw new Error(`${env.gugakApiBase}/ 로 시작하는 주소만 넣을 수 있습니다`); if (u.pathname.replace(/\/+$/, '') === base.pathname) throw new Error('기능 이름이 빠진 주소입니다. ‘국악 음원 목록 조회’의 주소를 끝까지 넣어 주세요'); return u.origin + u.pathname.replace(/\/+$/, '');
}
export async function gugakList(params: Record<string, string>, o: { key?: string; url?: string; tries?: number } = {}): Promise<Raw> {
  const u = new URL(o.url || env.gugakListUrl), given = o.key ?? env.gugakApiKey; for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v); u.searchParams.set('type', 'json');
  // 포털은 이미 URL 인코딩된 키와 원래 키를 모두 나눠 준다. 두 번 인코딩하지 않는다.
  let key = given; if (/%[0-9A-F]{2}/i.test(given)) try { key = decodeURIComponent(given); } catch { /* 그대로 쓴다 */ } u.searchParams.set('serviceKey', key);
  for (let n = 1; ; n++) try {
    const r = await fetch(u, { signal: AbortSignal.timeout(20_000), redirect: 'manual', cache: 'no-store' }), t = await r.text(); if (r.status === 401 || r.status === 403 || /SERVICE[_ ]?KEY[_ ]IS|SERVICE_ACCESS_DENIED/i.test(t)) throw stop(`${REFUSED}${/<returnReasonCode>|"resultCode"\s*:\s*"30"/.test(t) ? ' (오류 30)' : ''}`);
    if (r.status === 404 || /NO_OPENAPI_SERVICE|API not found/i.test(t)) throw stop(LOST); if (!r.ok) throw Object.assign(new Error(`음원 API 응답 ${r.status}`), { fatal: r.status < 500 && r.status !== 429 });
    let j: { response?: Raw } & Raw; try { j = JSON.parse(t); } catch { throw stop('음원 API 응답을 읽을 수 없습니다. 요청 주소를 확인해 주세요'); } const b = (j.response ?? j) as { header?: { resultCode?: string; resultMsg?: string }; body?: Raw };
    if (b.header?.resultCode && !/^0+$/.test(String(b.header.resultCode))) throw stop(`음원 API 오류 ${b.header.resultCode}: ${b.header.resultMsg ?? ''}`); if (!b.body) throw stop('음원 API 응답 모양이 계약 문서와 다릅니다'); return b.body;
  } catch (e) { const x = e as Error & { fatal?: boolean }; if (x.fatal || n >= (o.tries ?? 5)) throw new Error(x.message.replaceAll(key, '***')); await new Promise(f => setTimeout(f, Number(process.env.API_RETRY_MS ?? 1000) * 2 ** (n - 1))); }
}
export const gugakRows = (b: Raw): Raw[] => { const raw = b.items as Raw[] | { item?: Raw[] | Raw } | undefined; return Array.isArray(raw) ? raw : raw?.item ? [raw.item].flat() : []; };
