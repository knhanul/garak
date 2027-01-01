export type Kind = 'sound' | 'audio' | 'playlist' | 'video' | 'story';
export type SaveStatus = 'want' | 'practicing' | 'played' | 'recital';
export interface Save { kind: Kind; ref: string; label: string; status: SaveStatus | null; deleted?: boolean; updatedAt: string }
export interface Memo { id: string; kind: Kind; ref: string; body: string; conflict: boolean; deleted?: boolean; updatedAt: string }
export interface Library { prefs: { main: string | null; interests: string[]; listenOnly: boolean; updatedAt: string }; saves: Save[]; memos: Memo[] }
export const emptyLibrary = (): Library => ({ prefs: { main: null, interests: [], listenOnly: false, updatedAt: '1970-01-01T00:00:00.000Z' }, saves: [], memos: [] });

/**
 * 기기와 계정의 기록을 합친다. 저장 항목과 악기 설정은 나중 것을 쓴다.
 * 같은 메모를 양쪽에서 다르게 고쳤으면 하나를 고르지 않고 둘 다 남긴다. base 는 마지막으로 함께 본 시각이다.
 */
export function mergeLibrary(local: Library, remote: Library, base?: string, newId: () => string = () => crypto.randomUUID()): { library: Library; conflicts: number } {
  let conflicts = 0;
  const saves = new Map<string, Save>();
  for (const s of [...remote.saves, ...local.saves]) { const k = `${s.kind}:${s.ref}`, p = saves.get(k); if (!p || s.updatedAt >= p.updatedAt) saves.set(k, s); }
  const memos = new Map<string, Memo>(remote.memos.map(m => [m.id, m]));
  for (const m of local.memos) {
    const r = memos.get(m.id);
    if (!r || (r.body === m.body && !!r.deleted === !!m.deleted)) { if (!r || m.updatedAt > r.updatedAt) memos.set(m.id, m); continue; }
    const bothChanged = base !== undefined && m.updatedAt > base && r.updatedAt > base && !m.deleted && !r.deleted;
    const [win, lose] = m.updatedAt >= r.updatedAt ? [m, r] : [r, m]; memos.set(m.id, win);
    if (bothChanged) { conflicts++; const id = newId(); memos.set(id, { ...lose, id, conflict: true }); }
  }
  const prefs = local.prefs.updatedAt >= remote.prefs.updatedAt ? local.prefs : remote.prefs;
  return { library: { prefs, saves: [...saves.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)), memos: [...memos.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) }, conflicts };
}
