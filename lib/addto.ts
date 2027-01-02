'use client';
import { useSyncExternalStore } from 'react';
import type { QItem } from './queue.ts';
/** 어느 화면에서든 같은 ‘목록에 추가’ 창을 연다. */
let now: QItem[] | null = null; const subs = new Set<() => void>(), set = (v: QItem[] | null) => { now = v; subs.forEach(f => f()); };
export const addTo = { open: (v: QItem[]) => set(v), close: () => set(null) };
export const useAddTo = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => null);
