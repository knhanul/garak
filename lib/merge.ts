export type Kind = 'sound' | 'audio' | 'playlist' | 'video' | 'story';
export type SaveStatus = 'want' | 'practicing' | 'played' | 'recital';
export interface Save { kind: Kind; ref: string; label: string; status: SaveStatus | null; deleted?: boolean; updatedAt: string }
export interface Memo { id: string; kind: Kind; ref: string; body: string; conflict: boolean; deleted?: boolean; updatedAt: string }
export interface Prefs { main: string | null; interests: string[]; listenOnly: boolean; genres: string[]; artists: string[]; channels: string[]; regions: string[]; historyOff: boolean; clearedAt: string | null; updatedAt: string }
export interface ListItem { id: string; videoId: string; title: string; channel: string | null; duration: number | null; deleted?: boolean; updatedAt: string }
/** 나만의 목록. 항목마다 번호와 고친 시각이 있어, 두 기기에서 따로 담아도 둘 다 남는다. */
export interface MyList { id: string; title: string; items: ListItem[]; from?: string | null; deleted?: boolean; updatedAt: string }
/** 이 사이트에서 들은 기록. ref 는 v/영상번호 또는 a/음원번호, list 는 my:목록 또는 pl:편성. */
export interface Played { ref: string; label: string; channel: string | null; at: number; dur: number | null; list: string | null; done: boolean; deleted?: boolean; updatedAt: string }
export interface ShowSave { ref: string; label: string; deleted?: boolean; updatedAt: string }
export interface Library { prefs: Prefs; saves: Save[]; memos: Memo[]; lists: MyList[]; history: Played[]; shows: ShowSave[] }
const ZERO = '1970-01-01T00:00:00.000Z';
export const LIMIT = { lists: 200, items: 500, history: 300 };
export const emptyLibrary = (): Library => ({ prefs: { main: null, interests: [], listenOnly: false, genres: [], artists: [], channels: [], regions: [], historyOff: false, clearedAt: null, updatedAt: ZERO }, saves: [], memos: [], lists: [], history: [], shows: [] });
/** 앞 판이 적어 둔 기록에는 없는 칸을 채워 읽는다. */
export const fullLibrary = (x: Partial<Library> | null | undefined): Library => { const e = emptyLibrary(); return { ...e, ...x, prefs: { ...e.prefs, ...x?.prefs } }; };
const newer = <T extends { updatedAt: string }>(a: T | undefined, b: T) => !a || b.updatedAt >= a.updatedAt;
const latest = <T extends { updatedAt: string }>(remote: T[], local: T[], key: (x: T) => string) => { const m = new Map<string, T>(); for (const x of [...remote, ...local]) if (newer(m.get(key(x)), x)) m.set(key(x), x); return [...m.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)); };

/** 같은 목록을 두 곳에서 고쳤을 때. 이름과 순서는 나중 것을 따르고, 담은 영상은 어느 쪽 것도 잃지 않는다. */
export function mergeList(a: MyList, b: MyList): MyList {
  const [old, now] = b.updatedAt >= a.updatedAt ? [a, b] : [b, a], pick = new Map<string, ListItem>(); for (const i of [...old.items, ...now.items]) if (newer(pick.get(i.id), i)) pick.set(i.id, i);
  const order = now.items.map(i => i.id); old.items.forEach((i, k) => { if (order.includes(i.id)) return; const prev = old.items.slice(0, k).reverse().find(x => order.includes(x.id)); order.splice(prev ? order.indexOf(prev.id) + 1 : 0, 0, i.id); });
  return { ...now, items: order.map(i => pick.get(i)!) };
}
/**
 * 기기와 계정의 기록을 합친다. 저장 항목과 관심사는 나중 것을 쓴다.
 * 같은 메모를 양쪽에서 다르게 고쳤으면 하나를 고르지 않고 둘 다 남긴다. base 는 마지막으로 함께 본 시각이다.
 */
export function mergeLibrary(local: Library, remote: Library, base?: string, newId: () => string = () => crypto.randomUUID()): { library: Library; conflicts: number } {
  let conflicts = 0;
  const memos = new Map<string, Memo>(remote.memos.map(m => [m.id, m]));
  for (const m of local.memos) {
    const r = memos.get(m.id);
    if (!r || (r.body === m.body && !!r.deleted === !!m.deleted)) { if (!r || m.updatedAt > r.updatedAt) memos.set(m.id, m); continue; }
    const bothChanged = base !== undefined && m.updatedAt > base && r.updatedAt > base && !m.deleted && !r.deleted;
    const [win, lose] = m.updatedAt >= r.updatedAt ? [m, r] : [r, m]; memos.set(m.id, win);
    if (bothChanged) { conflicts++; const id = newId(); memos.set(id, { ...lose, id, conflict: true }); }
  }
  const prefs = { ...(local.prefs.updatedAt >= remote.prefs.updatedAt ? local.prefs : remote.prefs) };
  // 기록 지우기는 한쪽에서 했어도 지킨다. 지운 시각보다 앞선 기록은 되살리지 않는다.
  prefs.clearedAt = [local.prefs.clearedAt, remote.prefs.clearedAt].filter((x): x is string => !!x).sort().at(-1) ?? null;
  const lists = new Map<string, MyList>(remote.lists.map(l => [l.id, l])); for (const l of local.lists) { const r = lists.get(l.id); lists.set(l.id, r ? mergeList(r, l) : l); }
  return { library: { prefs, saves: latest(remote.saves, local.saves, s => `${s.kind}:${s.ref}`), memos: [...memos.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), lists: [...lists.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    history: latest(remote.history, local.history, h => h.ref).filter(h => !prefs.clearedAt || h.updatedAt > prefs.clearedAt).slice(0, LIMIT.history), shows: latest(remote.shows, local.shows, s => s.ref) }, conflicts };
}
export const sizeOf = (l: Library) => ({ saves: l.saves.filter(s => !s.deleted).length, memos: l.memos.filter(m => !m.deleted).length, lists: l.lists.filter(x => !x.deleted).length, history: l.history.filter(h => !h.deleted).length, shows: l.shows.filter(s => !s.deleted).length });
