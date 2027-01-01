import fs from 'node:fs/promises';
import path from 'node:path';
import { one } from '@/lib/db.ts';
import { env } from '@/lib/env.ts';
export const dynamic = 'force-dynamic';
/** DB가 살아 있으면 서비스는 정상이다. NAS 상태는 따로 알린다. */
export async function GET() {
  const db = await one('select 1 as ok').then(() => true).catch(() => false);
  const nas = await Promise.race([fs.stat(path.join(/* turbopackIgnore: true */ env.nasRoot, env.nasMarker)).then(() => true).catch(() => false), new Promise<boolean>(r => setTimeout(() => r(false), 2000))]);
  return Response.json({ ok: db, db, nas }, { status: db ? 200 : 503, headers: { 'Cache-Control': 'no-store' } });
}
