import { expect, type Page } from '@playwright/test';
import { seg } from '../helpers/fixture.ts';
import { E2E } from './env.ts';
export const A = seg(1), B = seg(2), CMP = `/compare?a=${A}&b=${B}`;
type S = { status: string; slot: string | null; from: number; to: number; clip: { id: string } | null; loop: boolean; rate: number; mode: string };
type W = { __garakPlayer: { state: S; now(): number } };
export const state = (p: Page) => p.evaluate(() => { const g = (window as unknown as W).__garakPlayer; return { ...g.state, now: g.now() }; });
export const playing = (p: Page, slot?: string) => expect.poll(async () => { const s = await state(p); return s.status === 'playing' && (!slot || s.slot === slot); }, { timeout: 6000 }).toBe(true);
export const ready = (p: Page) => expect(p.locator('.pitch[data-kind=pitch]').first()).toBeVisible();
export const mock = (o: object) => fetch(`${E2E.MOCK_URL}/__state`, { method: 'POST', body: JSON.stringify(o) }).then(r => r.json());
/** 지금 실제로 소리를 내는 노드 수. 겹쳐 나는지 확인한다. */
export const countNodes = (p: Page) => p.addInitScript(() => { const w = window as unknown as { __on: number }; w.__on = 0; const o = AudioBufferSourceNode.prototype.start, s = AudioBufferSourceNode.prototype.stop; AudioBufferSourceNode.prototype.start = function (...a: []) { w.__on++; (this as unknown as { k: boolean }).k = true; this.addEventListener('ended', () => off(this)); return o.apply(this, a); }; AudioBufferSourceNode.prototype.stop = function (...a: []) { off(this); return s.apply(this, a); }; const off = (n: AudioBufferSourceNode) => { const k = n as unknown as { k: boolean }; if (k.k) { k.k = false; w.__on--; } }; });
