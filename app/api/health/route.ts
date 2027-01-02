import fs from 'node:fs/promises';
import path from 'node:path';
import { one } from '@/lib/db.ts';
import { env } from '@/lib/env.ts';
import { lastBeat } from '@/lib/settings.ts';
export const dynamic = 'force-dynamic';
/** DB가 살아 있으면 서비스는 정상이다. NAS와 예약 실행기 상태는 따로 알린다. */
export async function GET() {
  const db = await one('select 1 as ok').then(() => true).catch(() => false);
  const nas = await Promise.race([fs.stat(path.join(/* turbopackIgnore: true */ env.nasRoot, env.nasMarker)).then(() => true).catch(() => false), new Promise<boolean>(r => setTimeout(() => r(false), 2000))]);
  const beat = await lastBeat().catch(() => undefined), scheduler = !!beat && Date.now() - beat.getTime() < 5 * 60_000;
  return Response.json({ ok: db, db, nas, scheduler }, { status: db ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
