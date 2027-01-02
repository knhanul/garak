import { z } from 'zod';
import { q } from './db.ts';
/** 운영자가 켜고 끄는 값. 밖에 무언가를 쓰는 일은 모두 꺼진 채로 시작한다. */
const Schemas = {
  autoPublish: z.object({ on: z.boolean().default(false), minSec: z.number().int().min(0).max(3600).default(60), maxSec: z.number().int().min(60).max(36_000).default(7200), perDay: z.number().int().min(1).max(50).default(12), block: z.array(z.string().max(40)).max(80).default(['강의', '강좌', '레슨', '배우기', '따라하기', '광고', '모집', '채용', '공고', '안내', '예고', '티저', '인터뷰', '기자간담회', '설명회', '라이브 방송', 'teaser', 'lesson', 'tutorial']) }),
  youtubeWrite: z.object({ on: z.boolean().default(false), maxOps: z.number().int().min(1).max(50).default(10) }),
  budget: z.object({ units: z.number().int().min(100).max(1_000_000).default(8000), search: z.number().int().min(0).max(100).default(20) }),
  ai: z.object({ mode: z.enum(['rules', 'file', 'auto']).default('rules'), dailyCalls: z.number().int().min(0).max(100).default(2), dailyTokens: z.number().int().min(0).max(2_000_000).default(40_000), fails: z.number().int().min(0).default(0) }),
  alerts: z.object({ on: z.boolean().default(false) }),
};
export type Settings = { [K in keyof typeof Schemas]: z.infer<(typeof Schemas)[K]> };
export async function settings(): Promise<Settings> {
  const rows = new Map((await q('select key,value from settings')).map(r => [r.key as string, r.value]));
  return Object.fromEntries(Object.entries(Schemas).map(([k, s]) => { const r = s.safeParse(rows.get(k) ?? {}); return [k, r.success ? r.data : s.parse({})]; })) as Settings;
}
export async function setSetting<K extends keyof Settings>(key: K, patch: Partial<Settings[K]>, by: string): Promise<Settings[K]> {
  const now = await settings(), r = Schemas[key].safeParse({ ...now[key], ...patch }); if (!r.success) throw new Error('설정값을 확인해 주세요');
  await q('insert into settings(key,value,updated_by) values($1,$2,$3) on conflict(key) do update set value=$2,updated_by=$3,updated_at=now()', [key, JSON.stringify(r.data), by]); return r.data as Settings[K];
}
export const beat = () => q(`insert into settings(key,value,updated_by) values('beat','{}','예약 실행기') on conflict(key) do update set updated_at=now()`);
export const lastBeat = async () => (await q(`select updated_at from settings where key='beat'`))[0]?.updated_at as Date | undefined;
