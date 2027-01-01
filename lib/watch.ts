'use client';
import { useSyncExternalStore } from 'react';
import { player } from './player.ts';
/** 이 화면에서 보기. 한 번에 하나만 열고, 열 때 사이트의 소리는 멈춘다. */
export interface Watching { videoId: string; title: string; channel: string; note?: string | null; list?: string; listTitle?: string }
let now: Watching | null = null; const subs = new Set<() => void>(), set = (w: Watching | null) => { now = w; subs.forEach(f => f()); };
export const watch = { open(w: Watching) { player.pause(); set(w); }, close() { set(null); } };
export const useWatch = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => now, () => null);
