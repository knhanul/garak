import { createHash } from 'node:crypto';
import { z } from 'zod';
import { currentUser, loginReady, sameOrigin } from '@/lib/auth.ts';
import { q, tx } from '@/lib/db.ts';
import { emptyLibrary, mergeLibrary, type Library } from '@/lib/merge.ts';
const kind = z.enum(['sound', 'audio', 'playlist', 'video', 'story']), at = z.iso.datetime();
const Body = z.object({
  prefs: z.object({ main: z.string().max(30).nullable(), interests: z.array(z.string().max(30)).max(20), listenOnly: z.boolean(), updatedAt: at }),
  saves: z.array(z.object({ kind, ref: z.string().min(1).max(200), label: z.string().max(200), status: z.enum(['want', 'practicing', 'played', 'recital']).nullable(), deleted: z.boolean().optional(), updatedAt: at })).max(3000),
  memos: z.array(z.object({ id: z.uuid(), kind, ref: z.string().max(200), body: z.string().max(4000), conflict: z.boolean(), deleted: z.boolean().optional(), updatedAt: at })).max(3000),
  seenAt: at.optional(),
});
const iso = (d: Date) => d.toISOString();
async function load(id: number): Promise<Library> {
  const [p, s, m] = await Promise.all([q('select * from user_prefs where user_id=$1', [id]), q('select * from user_saves where user_id=$1', [id]), q('select * from user_memos where user_id=$1', [id])]);
  return { prefs: p[0] ? { main: p[0].main_instrument, interests: p[0].interests, listenOnly: p[0].listen_only, updatedAt: iso(p[0].updated_at) } : emptyLibrary().prefs,
    saves: s.map(x => ({ kind: x.kind, ref: x.ref, label: x.label, status: x.status, deleted: x.deleted, updatedAt: iso(x.updated_at) })), memos: m.map(x => ({ id: x.id, kind: x.kind, ref: x.ref, body: x.body, conflict: x.conflict, deleted: x.deleted, updatedAt: iso(x.updated_at) })) };
}
const json = (b: unknown, status = 200) => Response.json(b, { status, headers: { 'Cache-Control': 'private, no-store' } });
export async function GET() { const u = await currentUser(); return json(u ? { user: { key: createHash('sha256').update(`garak:${u.id}`).digest('hex').slice(0, 16), nickname: u.nickname, isAdmin: u.isAdmin }, library: await load(u.id) } : { user: null, loginReady: loginReady() }); }
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return json({ message: '허용하지 않는 요청입니다' }, 403);
  const u = await currentUser(); if (!u) return json({ message: '로그인이 필요합니다' }, 401);
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return json({ message: '저장할 수 없는 내용입니다' }, 400);
  // 시계가 앞선 기기가 이후 수정을 영영 이기지 못하게 미래 시각은 지금으로 당긴다.
  const now = new Date().toISOString(), cap = (t: string) => t > now ? now : t; const { seenAt, ...d } = b.data;
  const mine: Library = { prefs: { ...d.prefs, updatedAt: cap(d.prefs.updatedAt) }, saves: d.saves.map(s => ({ ...s, updatedAt: cap(s.updatedAt) })), memos: d.memos.map(m => ({ ...m, updatedAt: cap(m.updatedAt) })) };
  const library = await tx(async c => {
    await c.query('select 1 from users where id=$1 for update', [u.id]);
    // 다른 사용자의 메모 번호를 보내도 그 메모를 읽거나 바꿀 수 없다.
    const taken = new Set((await c.query('select id from user_memos where id=any($1::uuid[]) and user_id<>$2', [mine.memos.map(m => m.id), u.id])).rows.map(r => r.id)); mine.memos = mine.memos.filter(m => !taken.has(m.id));
    const r = mergeLibrary(mine, await load(u.id), seenAt).library;
    await c.query(`insert into user_prefs values($1,$2,$3,$4,$5) on conflict(user_id) do update set main_instrument=$2,interests=$3,listen_only=$4,updated_at=$5`, [u.id, r.prefs.main, r.prefs.interests, r.prefs.listenOnly, r.prefs.updatedAt]);
    for (const s of r.saves) await c.query(`insert into user_saves(user_id,kind,ref,label,status,deleted,updated_at) values($1,$2,$3,$4,$5,$6,$7) on conflict(user_id,kind,ref) do update set label=$4,status=$5,deleted=$6,updated_at=$7`, [u.id, s.kind, s.ref, s.label, s.status, !!s.deleted, s.updatedAt]);
    for (const m of r.memos) await c.query(`insert into user_memos(id,user_id,kind,ref,body,conflict,deleted,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(id) do update set body=$5,conflict=$6,deleted=$7,updated_at=$8 where user_memos.user_id=$2`, [m.id, u.id, m.kind, m.ref, m.body, m.conflict, !!m.deleted, m.updatedAt]);
    return r;
  });
  return json({ library, seenAt: now });
}
