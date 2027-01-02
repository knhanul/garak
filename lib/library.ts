'use client';
import { useSyncExternalStore } from 'react';
import { emptyLibrary, fullLibrary, LIMIT, mergeLibrary, sizeOf, type Kind, type Library, type ListItem, type Memo, type MyList, type Played, type Prefs, type Save, type SaveStatus } from './merge.ts';
import type { QItem } from './queue.ts';
import { COOKIE, packTaste, type Taste } from './taste.ts';

const KEY = 'garak:library:v1', SEEN = 'garak:seen:v1', OWNER = 'garak:owner:v1';
const get = (k: string) => { try { return localStorage.getItem(k) ?? undefined; } catch { return undefined; } }, put = (k: string, v: string | null) => { try { if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* 저장 공간이 막힌 브라우저에서도 화면은 동작한다 */ } };
type User = { key: string; nickname: string | null; isAdmin: boolean };
/** merged 는 로그인하며 이 기기의 기록을 합친 결과, expired 는 로그인이 풀린 상태다. */
type State = { lib: Library; user: User | null; ready: boolean; sync: 'off' | 'ok' | 'busy' | 'error'; merged: { added: ReturnType<typeof sizeOf>; conflicts: number } | null; expired: boolean };
const initial: State = { lib: emptyLibrary(), user: null, ready: false, sync: 'off', merged: null, expired: false };
let state = initial, timer: ReturnType<typeof setTimeout> | undefined, epoch = 0, flight: AbortController | null = null, again = false; const subs = new Set<() => void>();
const set = (p: Partial<State>) => { state = { ...state, ...p }; subs.forEach(f => f()); }, now = () => new Date().toISOString(), write = (lib: Library) => put(KEY, JSON.stringify(lib));
function commit(lib: Library, wait = 600) { write(lib); set({ lib }); if (state.user) { clearTimeout(timer); timer = setTimeout(() => void push(), wait); } }

/** 서버가 첫 화면부터 맞게 그리도록 추천에 쓰는 관심사만 쿠키에도 둔다. 앞 판이 읽는 두 값도 함께 적는다. */
const tasteCookie = (t: Taste) => { for (const [k, v] of [[COOKIE, packTaste(t)], ['garak_inst', t.listenOnly ? '' : t.main ?? ''], ['garak_listen', t.listenOnly ? '1' : '']]) document.cookie = `${k}=${v};path=/;max-age=${v ? 31536000 : 0};samesite=lax`; };
/** 계정이 바뀌면 진행 중인 저장을 끊는다. 늦게 온 답은 버린다. */
const cut = () => { epoch++; clearTimeout(timer); flight?.abort(); flight = null; again = false; };
async function push() {
  if (!state.user) return; if (flight) { again = true; return; } const mine = epoch, c = new AbortController(); flight = c; set({ sync: 'busy' });
  try {
    const r = await fetch('/api/me', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...state.lib, owner: state.user.key, seenAt: get(SEEN) }), signal: c.signal }); if (mine !== epoch) return;
    if (r.status === 401) { cut(); set({ user: null, sync: 'off', expired: true }); return; } if (r.status === 409) { cut(); location.reload(); return; } if (!r.ok) throw new Error();
    const d = await r.json() as { library: Library; seenAt: string }; if (mine !== epoch) return; put(SEEN, d.seenAt); const lib = mergeLibrary(state.lib, fullLibrary(d.library)).library; write(lib); tasteCookie(lib.prefs); set({ lib, sync: 'ok' });
  } catch { if (mine === epoch) set({ sync: 'error' }); } finally { if (flight === c) flight = null; }
  if (mine === epoch && again) { again = false; void push(); }
}
const readLocal = () => { try { const raw = get(KEY); return raw ? fullLibrary(JSON.parse(raw)) : emptyLibrary(); } catch { return emptyLibrary(); } };
export async function boot() {
  set({ lib: readLocal(), ready: true });
  addEventListener('storage', e => { if (e.key === OWNER && (e.newValue ?? undefined) !== (state.user?.key)) { cut(); set({ user: null, sync: 'off', lib: readLocal() }); if (e.newValue) location.reload(); } else if (e.key === KEY) { if (e.newValue) set({ lib: fullLibrary(JSON.parse(e.newValue)) }); else { cut(); set({ lib: emptyLibrary(), user: null, sync: 'off' }); } } });
  addEventListener('visibilitychange', () => { if (document.hidden && timer && state.user) { clearTimeout(timer); void push(); } });
  const r = await fetch('/api/me', { cache: 'no-store' }).catch(() => null); if (!r?.ok) return;
  const d = await r.json() as { user: User | null; library: Library }; if (!d.user) { if (get(OWNER)) set({ expired: true }); return; }
  // 로그인이 풀린 채 남은 다른 사람의 기록은 지금 계정에 섞지 않는다. 주인이 없는 비회원 기록만 합친다.
  const owner = get(OWNER), theirs = fullLibrary(d.library), local = state.lib; cut();
  if (owner && owner !== d.user.key) { put(SEEN, null); write(theirs); tasteCookie(theirs.prefs); set({ lib: theirs }); }
  else if (!owner) { const had = sizeOf(local), a = mergeLibrary(local, theirs, get(SEEN)), differ = local.saves.filter(s => theirs.saves.some(t => t.kind === s.kind && t.ref === s.ref && (t.status !== s.status || !!t.deleted !== !!s.deleted))).length + (local.prefs.updatedAt > '1971' && theirs.prefs.updatedAt > '1971' && packTaste(local.prefs) !== packTaste(theirs.prefs) ? 1 : 0); if (Object.values(had).some(Boolean) || differ) set({ merged: { added: had, conflicts: a.conflicts + differ } }); }
  put(OWNER, d.user.key); set({ user: d.user, expired: false }); await push();
}
const live = <T extends { deleted?: boolean }>(xs: T[]) => xs.filter(x => !x.deleted);
const editList = (id: string, f: (l: MyList) => Partial<MyList> | null) => { const l = state.lib.lists.find(x => x.id === id); if (!l) return; const p = f(l); if (p) commit({ ...state.lib, lists: state.lib.lists.map(x => x.id === id ? { ...x, ...p, updatedAt: now() } : x) }); };
const item = (v: QItem): ListItem => ({ id: crypto.randomUUID(), videoId: v.videoId, title: v.title.slice(0, 300), channel: v.channel, duration: v.duration ?? null, updatedAt: now() });
export const library = {
  retry: () => push(), seenMerge: () => set({ merged: null }),
  toggle(kind: Kind, ref: string, label: string) { const s = state.lib.saves.find(x => x.kind === kind && x.ref === ref); const on = !(s && !s.deleted); upsertSave({ kind, ref, label: label.slice(0, 200), status: s?.status ?? null, deleted: !on, updatedAt: now() }); return on; },
  status(s: Save, status: SaveStatus | null) { upsertSave({ ...s, status, updatedAt: now() }); },
  memo(kind: Kind, ref: string, body: string, id?: string) {
    const memos = [...state.lib.memos], i = id ? memos.findIndex(m => m.id === id) : -1; const m: Memo = { id: id ?? crypto.randomUUID(), kind, ref, body, conflict: false, deleted: !body.trim(), updatedAt: now() };
    if (i >= 0) memos[i] = m; else if (body.trim()) memos.push(m); commit({ ...state.lib, memos });
  },
  prefs(p: Partial<Prefs>) { const prefs = { ...state.lib.prefs, ...p, updatedAt: now() }; tasteCookie(prefs); commit({ ...state.lib, prefs }); },
  show(ref: string, label: string) { const s = state.lib.shows.find(x => x.ref === ref), on = !(s && !s.deleted); commit({ ...state.lib, shows: [{ ref, label: label.slice(0, 200), deleted: !on, updatedAt: now() }, ...state.lib.shows.filter(x => x.ref !== ref)] }); return on; },

  /* ── 나만의 목록 ── */
  newList(title: string, items: QItem[] = [], from: string | null = null): string | null { if (live(state.lib.lists).length >= LIMIT.lists) return null; const id = crypto.randomUUID(); commit({ ...state.lib, lists: [{ id, title: title.trim().slice(0, 80) || '이름 없는 목록', items: items.slice(0, LIMIT.items).map(item), from, deleted: false, updatedAt: now() }, ...state.lib.lists] }); return id; },
  renameList: (id: string, title: string) => editList(id, () => title.trim() ? { title: title.trim().slice(0, 80) } : null),
  dropList: (id: string) => editList(id, () => ({ deleted: true })), bringList: (id: string) => editList(id, () => ({ deleted: false })),
  copyList(id: string) { const l = state.lib.lists.find(x => x.id === id); return l ? library.newList(`${l.title} 사본`.slice(0, 80), live(l.items)) : null; },
  /** 이미 있는 영상은 다시 넣지 않고 몇 번째인지 알려 준다. */
  addTo(id: string, vs: QItem[]): { added: number; dup: { title: string; n: number }[]; full: boolean } { const l = state.lib.lists.find(x => x.id === id); if (!l) return { added: 0, dup: [], full: false }; const has = live(l.items), dup = vs.flatMap(v => { const n = has.findIndex(i => i.videoId === v.videoId); return n >= 0 ? [{ title: v.title, n: n + 1 }] : []; }), fresh = vs.filter((v, k) => !has.some(i => i.videoId === v.videoId) && vs.findIndex(x => x.videoId === v.videoId) === k), room = Math.max(0, LIMIT.items - has.length); if (fresh.length && room) editList(id, x => ({ items: [...x.items, ...fresh.slice(0, room).map(item)] })); return { added: Math.min(fresh.length, room), dup, full: fresh.length > room }; },
  dropItem: (id: string, it: string, gone = true) => editList(id, l => ({ items: l.items.map(i => i.id === it ? { ...i, deleted: gone, updatedAt: now() } : i) })),
  moveItem: (id: string, it: string, to: number) => editList(id, l => { const on = live(l.items), k = on.findIndex(i => i.id === it); if (k < 0 || to < 0 || to >= on.length || k === to) return null; const [x] = on.splice(k, 1); on.splice(to, 0, x); return { items: [...on, ...l.items.filter(i => i.deleted)] }; }),

  /* ── 들은 기록 ── */
  played(p: Omit<Played, 'updatedAt' | 'deleted'>, soon = false) { if (state.lib.prefs.historyOff) return; commit({ ...state.lib, history: [{ ...p, label: p.label.slice(0, 300), updatedAt: now() }, ...state.lib.history.filter(h => h.ref !== p.ref)].slice(0, LIMIT.history) }, soon ? 600 : 20_000); },
  forgetOne(ref: string) { commit({ ...state.lib, history: state.lib.history.map(h => h.ref === ref ? { ...h, deleted: true, updatedAt: now() } : h) }); },
  forgetAll() { const t = now(); commit({ ...state.lib, history: [], prefs: { ...state.lib.prefs, clearedAt: t, updatedAt: t } }); },
  historyOff(off: boolean) { library.prefs({ historyOff: off }); },

  /* ── 옮기기 ── */
  file: () => JSON.stringify({ kind: 'nuni-gugak-library', version: 1, savedAt: now(), library: state.lib }),
  /** 다른 주소나 기기에서 내려받은 기록을 지금 기록에 합친다. 지우거나 덮어쓰지 않는다. */
  read(text: string): { added: ReturnType<typeof sizeOf> } { const j = JSON.parse(text) as { kind?: string; version?: number; library?: Partial<Library> }, x = j.library; if (j.kind !== 'nuni-gugak-library' || j.version !== 1 || !x || typeof x !== 'object' || [x.saves, x.memos, x.lists, x.history, x.shows].some(a => a !== undefined && !Array.isArray(a))) throw new Error('누니 국악에서 내려받은 파일이 아니에요'); const before = sizeOf(state.lib), m = mergeLibrary(fullLibrary(x), state.lib).library; tasteCookie(m.prefs); commit(m); const after = sizeOf(m); return { added: Object.fromEntries(Object.entries(after).map(([k, v]) => [k, Math.max(0, v - before[k as keyof typeof before])])) as ReturnType<typeof sizeOf> }; },
  /** 로그아웃하면 그 계정의 기록은 이 기기에서 지운다. */
  forget() { cut(); for (const k of [KEY, SEEN, OWNER]) put(k, null); tasteCookie(emptyLibrary().prefs); set({ lib: emptyLibrary(), user: null, sync: 'off', merged: null, expired: false }); },
};
function upsertSave(s: Save) { const saves = state.lib.saves.filter(x => !(x.kind === s.kind && x.ref === s.ref)); commit({ ...state.lib, saves: [s, ...saves] }); }
export const liveItems = (l: MyList) => live(l.items), liveLists = (l: Library) => live(l.lists);
export const useLibrary = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state, () => initial);
