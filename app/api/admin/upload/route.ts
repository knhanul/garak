import { createWriteStream } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { currentUser, sameOrigin } from '@/lib/auth.ts';
import { q } from '@/lib/db.ts';
import { env } from '@/lib/env.ts';
const NAME = /^(manifest\.csv|json\.zip|AUD-\d{4}-\d{6}\.(wav|json))$/, MAX: Record<string, number> = { '.csv': 20 << 20, '.zip': 200 << 20, '.wav': 300 << 20, '.json': 4 << 20 };
const no = (message: string, status = 400) => Response.json({ message }, { status });
async function gate(req: Request) { if (!sameOrigin(req)) return no('다른 곳에서 보낸 요청입니다', 403); const u = await currentUser(); return u?.isAdmin ? u : no('관리 권한이 없습니다', 403); }
const dirOf = (b: string | null) => b && /^[a-f0-9]{16}$/.test(b) ? path.join(/* turbopackIgnore: true */ env.inboxRoot, b) : null;
export async function PUT(req: Request) {
  const g = await gate(req); if (g instanceof Response) return g; const p = new URL(req.url).searchParams, dir = dirOf(p.get('batch')), name = p.get('name') ?? ''; if (!dir || !NAME.test(name) || !req.body) return no('파일 이름을 확인해 주세요');
  const max = MAX[path.extname(name)], dst = path.join(/* turbopackIgnore: true */ dir, name); let n = 0, head = Buffer.alloc(0); await fs.mkdir(dir, { recursive: true });
  const meter = new Transform({ transform(c: Buffer, _, cb) { n += c.length; if (head.length < 12) head = Buffer.concat([head, c]).subarray(0, 12); cb(n > max ? new Error('파일이 너무 큽니다') : null, c); } });
  try { await pipeline(Readable.fromWeb(req.body as import('node:stream/web').ReadableStream), meter, createWriteStream(`${dst}.part`));
    if (name.endsWith('.wav') && !(head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WAVE')) throw new Error('WAV 파일이 아닙니다'); if (name.endsWith('.zip') && head.toString('latin1', 0, 2) !== 'PK') throw new Error('ZIP 파일이 아닙니다');
    await fs.rename(`${dst}.part`, dst); return Response.json({ size: n }); } catch (e) { await fs.rm(`${dst}.part`, { force: true }); return no((e as Error).message, 413); }
}
export async function POST(req: Request) {
  const g = await gate(req); if (g instanceof Response) return g; const b = new URL(req.url).searchParams.get('batch'), dir = dirOf(b); if (!dir || !(await fs.readdir(dir).catch(() => [])).length) return no('올린 파일이 없습니다');
  await q(`insert into jobs(kind,key,payload) values('import',$1,$2) on conflict do nothing`, [b, JSON.stringify({ by: g.nickname ?? `#${g.id}` })]); return Response.json({ ok: true });
}
