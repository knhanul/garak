import { one, q } from './db.ts';
import { settings } from './settings.ts';
/** YouTube API 하루 사용량. 검색은 따로 세는 하루 100번짜리 통이다. 하루의 시작은 태평양 시간 자정이다. */
const DAY = `(now() at time zone 'America/Los_Angeles')::date`;
export async function used(bucket: string) { return ((await one(`select units from api_usage where day=${DAY} and bucket=$1`, [bucket]))?.units ?? 0) as number; }
/** 쓰기 전에 먼저 적는다. 응답을 못 받아도 쓴 것으로 보는 편이 안전하다. 예산을 넘으면 false. */
export async function spend(bucket: 'units' | 'search', cost: number): Promise<boolean> {
  const cap = (await settings()).budget[bucket];
  const r = await one(`insert into api_usage(day,bucket,units,calls) select ${DAY},$1,$2::int,1 where $2::int<=$3::int on conflict(day,bucket) do update set units=api_usage.units+$2::int,calls=api_usage.calls+1 where api_usage.units+$2::int<=$3::int returning units`, [bucket, cost, cap]);
  return !!r;
}
/** AI 호출처럼 예산이 설정의 다른 자리에 있는 것. */
export const count = (bucket: string, units: number) => q(`insert into api_usage(day,bucket,units,calls) values(${DAY},$1,$2::int,1) on conflict(day,bucket) do update set units=api_usage.units+$2::int,calls=api_usage.calls+1`, [bucket, units]);
export const today = async () => Object.fromEntries((await q(`select bucket,units,calls from api_usage where day=${DAY}`)).map(r => [r.bucket, { units: r.units, calls: r.calls }])) as Record<string, { units: number; calls: number }>;
