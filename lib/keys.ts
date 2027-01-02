import { q } from './db.ts';
import { stored } from './env.ts';
import { dropSecret, putSecret, unseal } from './seal.ts';
/** 관리 화면에서 등록하는 키. 값은 TOKEN_KEY로 잠가 DB에 두고, 화면과 기록에는 끝 네 글자만 남긴다. */
export const KEYS = ['YOUTUBE_API_KEY', 'YOUTUBE_CHANNEL_ID', 'YOUTUBE_OAUTH_CLIENT_ID', 'YOUTUBE_OAUTH_CLIENT_SECRET', 'KOPIS_API_KEY', 'GUGAK_API_KEY', 'GUGAK_API_LIST_URL'] as const;
export type KeyName = typeof KEYS[number];
/** 저장돼 있지만 열쇠가 바뀌어 열 수 없는 것. 다시 넣어야 한다. */
export const unread = new Set<string>();
let at = 0;
/** 저장한 키를 불러온다. 웹, 실행기, 작업자가 저마다 읽으므로 다시 켜지 않아도 몇 초 안에 반영된다. DB가 답하지 않으면 지금 값을 그대로 쓴다. */
export async function loadKeys(now = false) {
  if (!now && Date.now() - at < 5000) return; at = Date.now(); let rows; try { rows = await q(`select name,sealed from secrets where name like 'key:%'`); } catch { return; }
  const next = new Map<string, string>(); unread.clear(); for (const r of rows) { const n = (r.name as string).slice(4); if (!(KEYS as readonly string[]).includes(n)) continue; try { next.set(n, unseal(r.sealed)); } catch { unread.add(n); } }
  for (const n of stored.keys()) if (!next.has(n)) stored.delete(n); for (const [n, v] of next) stored.set(n, v);
}
export const tail = (v: string) => v.length >= 12 ? v.slice(-4) : '';
export async function saveKey(name: KeyName, v: string, by: string) { await putSecret(`key:${name}`, v, { tail: tail(v), by }); await loadKeys(true); }
export async function removeKey(name: KeyName) { await dropSecret(`key:${name}`); await loadKeys(true); }
export interface KeyState { name: KeyName; from: 'admin' | 'server' | 'none' | 'broken'; tail: string; by: string | null; at: Date | null }
/** 화면에 보여 줄 상태. 값은 담지 않는다. */
export async function keyStates(): Promise<Record<KeyName, KeyState>> {
  await loadKeys(true); const rows = await q(`select name,meta,updated_at from secrets where name like 'key:%'`);
  return Object.fromEntries(KEYS.map(name => { const r = rows.find(x => x.name === `key:${name}`), env = process.env[name] ?? ''; return [name, r ? { name, from: unread.has(name) ? 'broken' : 'admin', tail: r.meta.tail ?? '', by: r.meta.by ?? null, at: r.updated_at } : { name, from: env ? 'server' : 'none', tail: tail(env), by: null, at: null }]; })) as Record<KeyName, KeyState>;
}
