import { randomBytes } from 'node:crypto';
import { one, q } from './db.ts';
import { env } from './env.ts';
import { gugakList, gugakListUrl, gugakRows } from './gugak.ts';
import { loadKeys, tail } from './keys.ts';
import { putSecret } from './seal.ts';
import { cultures, cultureUrl, tryCulture, tryKopis, type Culture } from './shows.ts';
import { spend } from './usage.ts';
/** 키를 저장하기 전에 실제로 한 번 불러 본다. 틀린 키는 거절하고, 상대가 답하지 않으면 저장하되 그렇다고 알린다. 오류 글에 키를 담지 않는다. */
export type Check = { ok: string } | { later: string };
const flat = (v: string) => v.replace(/\s+/g, '');
export async function checkApiKey(key: string, channel = env.youtubeChannelId): Promise<Check> {
  await spend('units', 1); const u = new URL(`${env.youtubeApiBase}/${channel ? 'channels' : 'videoCategories'}`); u.search = new URLSearchParams(channel ? { part: 'snippet', id: channel } : { part: 'snippet', regionCode: 'KR' }).toString();
  const r = await fetch(u, { headers: { 'X-goog-api-key': key }, signal: AbortSignal.timeout(10_000), cache: 'no-store' }).catch(() => null); if (!r || r.status >= 500) return { later: '지금은 YouTube가 답하지 않아 키를 확인하지 못했습니다' }; if (r.ok) return { ok: 'YouTube에서 키를 확인했습니다' };
  const t = await r.text(); if (/quota|rateLimit/i.test(t)) return { later: '오늘 쓸 수 있는 양을 넘어 키를 확인하지 못했습니다' };
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used/i.test(t)) throw new Error('키는 맞지만 YouTube Data API v3가 꺼져 있습니다. Google Cloud의 API 라이브러리에서 켠 뒤 몇 분 있다가 다시 저장해 주세요');
  if (/REFERRER|referer|IP_ADDRESS_BLOCKED|ipRefererBlocked|SERVICE_BLOCKED|ANDROID|IOS_APP/i.test(t)) throw new Error('키에 걸린 제한 때문에 서버에서 쓸 수 없습니다. 애플리케이션 제한은 ‘없음’이나 ‘IP 주소’로, API 제한은 YouTube Data API v3로 정해 주세요');
  throw new Error(/API_KEY_INVALID|API key not valid|keyInvalid/i.test(t) ? 'YouTube가 이 키를 받아 주지 않았습니다. 다시 복사해 넣어 주세요' : `YouTube가 키를 거절했습니다 (${r.status})`);
}
export async function checkChannel(id: string): Promise<Check> {
  if (!/^UC[\w-]{22}$/.test(id)) throw new Error('채널 ID는 UC로 시작하는 24글자입니다. @이름이 아니라 YouTube 스튜디오 > 설정 > 채널 > 고급 설정에 있는 값을 넣어 주세요'); if (!env.youtubeApiKey) return { later: 'API 키가 없어 채널 이름은 확인하지 못했습니다' };
  await spend('units', 1); const u = new URL(`${env.youtubeApiBase}/channels`); u.search = new URLSearchParams({ part: 'snippet', id }).toString(); const r = await fetch(u, { headers: { 'X-goog-api-key': env.youtubeApiKey }, signal: AbortSignal.timeout(10_000), cache: 'no-store' }).catch(() => null); if (!r?.ok) return { later: '지금은 채널을 확인하지 못했습니다' };
  const c = (await r.json() as { items?: { snippet: { title: string } }[] }).items?.[0]; if (!c) throw new Error('그 ID의 채널을 찾지 못했습니다'); return { ok: `‘${c.snippet.title}’ 채널입니다` };
}
/** 일부러 틀린 코드를 보내 본다. 클라이언트가 틀리면 invalid_client, 맞으면 코드만 틀렸다고 답한다. */
export async function checkClient(id: string, secret: string): Promise<Check> {
  if (!/^[\w-]+\.apps\.googleusercontent\.com$/.test(id)) throw new Error('클라이언트 ID는 .apps.googleusercontent.com으로 끝납니다');
  const r = await fetch(env.youtubeTokenUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ grant_type: 'authorization_code', code: 'check', client_id: id, client_secret: secret, redirect_uri: `${env.siteUrl}/auth/youtube/callback` }), signal: AbortSignal.timeout(10_000), cache: 'no-store' }).catch(() => null); if (!r || r.status >= 500) return { later: '지금은 Google이 답하지 않아 확인하지 못했습니다' };
  const t = await r.text(); if (/invalid_client|unauthorized_client/.test(t)) throw new Error('Google이 클라이언트 ID나 보안 비밀을 받아 주지 않았습니다. 두 값을 다시 복사해 주세요'); if (/redirect_uri_mismatch/.test(t)) throw new Error(`Google Cloud의 ‘승인된 리디렉션 URI’에 ${env.siteUrl}/auth/youtube/callback 을 먼저 더해 주세요`); return { ok: 'Google에서 클라이언트를 확인했습니다' };
}
const down = (e: unknown) => /응답 (5\d\d|429)|연결하지 못했습니다|제때 답하지|fetch failed|timeout|aborted/i.test((e as Error).message);
export async function checkKopis(key: string): Promise<Check> { try { const n = await tryKopis(key); return { ok: n ? 'KOPIS에서 국악 공연을 읽었습니다' : 'KOPIS에서 키를 확인했습니다' }; } catch (e) { if (down(e)) return { later: '지금은 KOPIS가 답하지 않아 키를 확인하지 못했습니다' }; throw e; } }

/** 음원 목록을 한 줄만 읽어 본다. 주소를 비우면 지금 쓰는 주소로 확인한다. */
export async function checkGugak(key: string, url: string): Promise<{ check: Check; url: string }> {
  const to = url ? gugakListUrl(url) : ''; try { const b = await gugakList({ numOfRows: '1', pageNo: '1' }, { key, url: to, tries: 2 }), row = gugakRows(b)[0], total = Number(b.totalCount) || 0; if (row && !row.audioNo) return { url: to, check: { later: `연결은 됐지만 음원 번호를 찾지 못했습니다. 응답의 항목: ${Object.keys(row).slice(0, 20).join(', ')}` } }; return { url: to, check: { ok: total ? `국립국악원 음원 목록 ${total.toLocaleString()}건을 확인했습니다` : '국립국악원에서 키를 확인했습니다' } }; } catch (e) { if (down(e)) return { url: to, check: { later: `공공데이터포털이 답하지 않아 키를 확인하지 못했습니다${to ? '' : '. 계속 그러면 명세서에 적힌 목록 조회 요청 주소도 함께 넣어 주세요'}` } }; throw e; }
}

/* ── 문화데이터광장. API마다 키와 주소가 한 벌이다. ── */
export interface CultureState { id: string; label: string; url: string; tail: string; by: string | null; at: Date; broken: boolean; total: number | null; found: Date | null }
export async function cultureStates(): Promise<CultureState[]> {
  const ok = new Map((await cultures()).map(c => [c.id, !!c.key])); return (await q(`select s.name,s.meta,s.updated_at,i.last_total,i.updated_at found from secrets s left join ingest_state i on i.source='shows-culture-'||substr(s.name,9) where s.name like 'culture:%' order by s.updated_at`)).map(r => { const id = r.name.slice(8); return { id, label: r.meta.label, url: r.meta.url, tail: r.meta.tail ?? '', by: r.meta.by ?? null, at: r.updated_at, broken: !ok.get(id), total: r.last_total, found: r.found }; });
}
export async function saveCulture(id: string | null, f: { label: string; key: string; url: string }, by: string): Promise<{ message: string; problems: string[] }> {
  const all = await cultures(), old = id ? all.find(c => c.id === id) : undefined; if (id && !old) throw new Error('이미 지운 연결입니다'); if (!id && all.length >= 10) throw new Error('열 개까지 등록할 수 있습니다');
  const c: Culture = { id: id ?? randomBytes(6).toString('hex'), label: f.label || old?.label || '국립국악원 공연정보', key: flat(f.key) || old?.key || '', url: f.url ? cultureUrl(f.url) : '' }; if (c.key.length < 8) throw new Error('서비스키를 넣어 주세요'); if (c.url && all.some(x => x.id !== c.id && x.url === c.url)) throw new Error('같은 요청 주소를 이미 등록했습니다');
  let message = '서비스키를 보관했습니다. 공연을 모으려면 요청 주소도 필요합니다.', problems: string[] = [];
  if (c.url) try { const t = await tryCulture(c); message = t.problem ? '연결은 됐지만 공연으로 읽지 못했습니다. 저장은 해 두었습니다.' : `연결했습니다. 자료 ${t.total.toLocaleString()}건 가운데 첫 쪽에서 앞으로 있을 공연 ${t.upcoming}회를 읽었습니다. 곧 전체를 모읍니다.`; problems = t.problem ? [t.problem] : t.sample; } catch (e) { if (!down(e)) throw e; message = '저장했습니다. 지금은 상대 서버가 답하지 않아 키를 확인하지 못했습니다. 다음 수집 때 다시 봅니다.'; }
  await putSecret(`culture:${c.id}`, c.key, { label: c.label, url: c.url, tail: tail(c.key), by }); await q('update performances set source=$2 where provider=$1 and source<>$2', [`culture-${c.id}`, `문화데이터광장 ${c.label}`]); return { message, problems };
}
export const dropCulture = async (id: string) => { if (!await one('delete from secrets where name=$1 returning 1', [`culture:${id}`])) throw new Error('이미 지운 연결입니다'); await loadKeys(true); };
