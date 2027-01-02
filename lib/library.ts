'use client';
import { useSyncExternalStore } from 'react';
import { emptyLibrary, mergeLibrary, type Kind, type Library, type Memo, type Save, type SaveStatus } from './merge.ts';

const KEY = 'garak:library:v1', SEEN = 'garak:seen:v1', OWNER = 'garak:owner:v1';
const seen = () => { try { return localStorage.getItem(SEEN) ?? undefined; } catch { return undefined; } };
type State = { lib: Library; user: { nickname: string | null; isAdmin: boolean } | null; ready: boolean; sync: 'off' | 'ok' | 'busy' | 'error' };
const initial: State = { lib: emptyLibrary(), user: null, ready: false, sync: 'off' };
let state = initial, timer: ReturnType<typeof setTimeout> | undefined; const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach(f => f()); };
const now = () => new Date().toISOString();
/** 로그아웃하면 그 계정의 기록은 이 기기에서 지운다. */
const write = (lib: Library) => { try { localStorage.setItem(KEY, JSON.stringify(lib)); } catch { /* 저장 공간이 막힌 브라우저에서도 화면은 동작한다 */ } };
function commit(lib: Library) { write(lib); set({ lib }); if (state.user) { clearTimeout(timer); timer = setTimeout(() => void push(), 600); } }

/** 서버가 첫 화면부터 맞게 그리도록 고른 악기와 감상 중심 여부를 쿠키에도 둔다. */
const tasteCookie = (p: { main: string | null; listenOnly: boolean }) => { for (const [k, v] of [['garak_inst', p.listenOnly ? '' : p.main ?? ''], ['garak_listen', p.listenOnly ? '1' : '']]) document.cookie = `${k}=${v};path=/;max-age=${v ? 31536000 : 0};samesite=lax`; };
async function push() {
  set({ sync: 'busy' });
  try {
    const r = await fetch('/api/me', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...state.lib, seenAt: seen() }) });
    if (r.status === 401) { set({ user: null, sync: 'off' }); return; } if (!r.ok) throw new Error();
    const d = await r.json() as { library: Library; seenAt: string }; try { localStorage.setItem(SEEN, d.seenAt); } catch { /* 무시 */ } const lib = mergeLibrary(state.lib, d.library).library; write(lib); tasteCookie(lib.prefs); set({ lib, sync: 'ok' });
  } catch { set({ sync: 'error' }); }
}
export async function boot() {
  let lib = emptyLibrary(); try { const raw = localStorage.getItem(KEY); if (raw) lib = { ...emptyLibrary(), ...JSON.parse(raw) }; } catch { /* 손상된 값은 새로 시작 */ }
  set({ lib, ready: true });
  addEventListener('storage', e => { if (e.key === KEY && e.newValue) set({ lib: JSON.parse(e.newValue) }); });
  const r = await fetch('/api/me').catch(() => null); if (!r?.ok) return;
  const d = await r.json() as { user: State['user'] & { key: string } | null; library: Library }; if (!d.user) return;
  // 로그인이 풀린 채 남은 다른 사람의 기록은 지금 계정에 섞지 않는다. 주인이 없는 비회원 기록만 합친다.
  try { const owner = localStorage.getItem(OWNER); if (owner && owner !== d.user.key) { localStorage.removeItem(SEEN); write(d.library); set({ lib: d.library }); } localStorage.setItem(OWNER, d.user.key); } catch { /* 저장 공간이 막힌 브라우저 */ }
  set({ user: d.user }); await push();
}
export const library = {
  retry: () => push(),
  toggle(kind: Kind, ref: string, label: string) { const s = state.lib.saves.find(x => x.kind === kind && x.ref === ref); const on = !(s && !s.deleted); upsertSave({ kind, ref, label, status: s?.status ?? null, deleted: !on, updatedAt: now() }); return on; },
  status(s: Save, status: SaveStatus | null) { upsertSave({ ...s, status, updatedAt: now() }); },
  memo(kind: Kind, ref: string, body: string, id?: string) {
    const memos = [...state.lib.memos], i = id ? memos.findIndex(m => m.id === id) : -1; const m: Memo = { id: id ?? crypto.randomUUID(), kind, ref, body, conflict: false, deleted: !body.trim(), updatedAt: now() };
    if (i >= 0) memos[i] = m; else if (body.trim()) memos.push(m); commit({ ...state.lib, memos });
  },
  prefs(p: Partial<Library['prefs']>) {
    const prefs = { ...state.lib.prefs, ...p, updatedAt: now() }; tasteCookie(prefs); commit({ ...state.lib, prefs });
  },
  forget() { try { localStorage.removeItem(KEY); localStorage.removeItem(SEEN); localStorage.removeItem(OWNER); } catch { /* 무시 */ } tasteCookie({ main: null, listenOnly: false }); },
};
function upsertSave(s: Save) { const saves = state.lib.saves.filter(x => !(x.kind === s.kind && x.ref === s.ref)); commit({ ...state.lib, saves: [s, ...saves] }); }
export const useLibrary = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => initial);
