import { createHash } from 'node:crypto';
import { z } from 'zod';
import { currentUser, loginReady, sameOrigin } from '@/lib/auth.ts';
import { q, tx } from '@/lib/db.ts';
import { emptyLibrary, LIMIT, mergeLibrary, sizeOf, type Library } from '@/lib/merge.ts';
const kind = z.enum(['sound', 'audio', 'playlist', 'video', 'story']), at = z.iso.datetime(), slugs = (n: number) => z.array(z.string().max(30)).max(n).optional();
const Item = z.object({ id: z.uuid(), videoId: z.string().regex(/^[\w-]{11}$/), title: z.string().max(300), channel: z.string().max(200).nullable(), duration: z.number().min(0).max(1e6).nullable(), deleted: z.boolean().optional(), updatedAt: at });
/** 새 칸은 모두 없어도 된다. 앞 판 화면이 보낸 저장도 그대로 받고, 없는 칸은 서버에 있는 값을 지킨다. */
const Body = z.object({
  owner: z.string().max(40).optional(),
  prefs: z.object({ main: z.string().max(30).nullable(), interests: z.array(z.string().max(30)).max(40), listenOnly: z.boolean(), genres: slugs(20), artists: slugs(40), channels: slugs(60), regions: slugs(20), historyOff: z.boolean().optional(), clearedAt: at.nullable().optional(), updatedAt: at }),
  saves: z.array(z.object({ kind, ref: z.string().min(1).max(200), label: z.string().max(200), status: z.enum(['want', 'practicing', 'played', 'recital']).nullable(), deleted: z.boolean().optional(), updatedAt: at })).max(3000),
  memos: z.array(z.object({ id: z.uuid(), kind, ref: z.string().max(200), body: z.string().max(4000), conflict: z.boolean(), deleted: z.boolean().optional(), updatedAt: at })).max(3000),
  lists: z.array(z.object({ id: z.uuid(), title: z.string().min(1).max(80), items: z.array(Item).max(LIMIT.items * 2), from: z.string().max(80).nullable().optional(), deleted: z.boolean().optional(), updatedAt: at })).max(LIMIT.lists * 2).optional(),
  history: z.array(z.object({ ref: z.string().regex(/^(v\/[\w-]{11}|a\/[\w-]{1,40})$/), label: z.string().max(300), channel: z.string().max(200).nullable(), at: z.number().min(0).max(1e6), dur: z.number().min(0).max(1e6).nullable(), list: z.string().max(80).nullable(), done: z.boolean(), deleted: z.boolean().optional(), updatedAt: at })).max(LIMIT.history * 2).optional(),
  shows: z.array(z.object({ ref: z.string().regex(/^\d{1,12}$/), label: z.string().max(200), deleted: z.boolean().optional(), updatedAt: at })).max(1000).optional(),
  seenAt: at.optional(),
});
const iso = (d: Date) => d.toISOString();
async function load(id: number): Promise<Library> {
  const [p, s, m, l, h, g] = await Promise.all(['user_prefs', 'user_saves', 'user_memos', 'user_lists', 'user_history', 'user_shows'].map(t => q(`select * from ${t} where user_id=$1`, [id])));
  return { prefs: p[0] ? { main: p[0].main_instrument, interests: p[0].interests, listenOnly: p[0].listen_only, genres: p[0].genres, artists: p[0].artists, channels: p[0].channels, regions: p[0].regions, historyOff: p[0].history_off, clearedAt: p[0].cleared_at && iso(p[0].cleared_at), updatedAt: iso(p[0].updated_at) } : emptyLibrary().prefs,
    saves: s.map(x => ({ kind: x.kind, ref: x.ref, label: x.label, status: x.status, deleted: x.deleted, updatedAt: iso(x.updated_at) })), memos: m.map(x => ({ id: x.id, kind: x.kind, ref: x.ref, body: x.body, conflict: x.conflict, deleted: x.deleted, updatedAt: iso(x.updated_at) })),
    lists: l.map(x => ({ id: x.id, title: x.title, items: x.items, from: x.copied_from, deleted: x.deleted, updatedAt: iso(x.updated_at) })), history: h.map(x => ({ ref: x.ref, label: x.label, channel: x.channel, at: x.at_sec, dur: x.dur_sec, list: x.list, done: x.done, deleted: x.deleted, updatedAt: iso(x.updated_at) })), shows: g.map(x => ({ ref: x.ref, label: x.label, deleted: x.deleted, updatedAt: iso(x.updated_at) })) };
}
const json = (b: unknown, status = 200) => Response.json(b, { status, headers: { 'Cache-Control': 'private, no-store' } }), keyOf = (id: number) => createHash('sha256').update(`garak:${id}`).digest('hex').slice(0, 16);
export async function GET() { const u = await currentUser(); return json(u ? { user: { key: keyOf(u.id), nickname: u.nickname, isAdmin: u.isAdmin }, library: await load(u.id) } : { user: null, loginReady: loginReady() }); }
export async function PUT(req: Request) {
  if (!sameOrigin(req)) return json({ message: '허용하지 않는 요청입니다' }, 403);
  const u = await currentUser(); if (!u) return json({ message: '로그인이 필요합니다' }, 401);
  const b = Body.safeParse(await req.json().catch(() => null)); if (!b.success) return json({ message: '저장할 수 없는 내용입니다' }, 400);
  // 다른 탭에서 계정을 바꾼 뒤 늦게 도착한 저장은 지금 계정에 섞지 않는다. 계정은 언제나 세션에서 정한다.
  if (b.data.owner && b.data.owner !== keyOf(u.id)) return json({ message: '계정이 바뀌었습니다' }, 409);
  // 시계가 앞선 기기가 이후 수정을 영영 이기지 못하게 미래 시각은 지금으로 당긴다.
  const now = new Date().toISOString(), cap = (t: string) => t > now ? now : t, fix = <T extends { updatedAt: string }>(xs: T[] | undefined) => (xs ?? []).map(x => ({ ...x, updatedAt: cap(x.updatedAt) })), { seenAt, ...d } = b.data;
  const { library, before } = await tx(async c => {
    await c.query('select 1 from users where id=$1 for update', [u.id]); const old = await load(u.id), op = old.prefs;
    const mine: Library = { prefs: { ...d.prefs, genres: d.prefs.genres ?? op.genres, artists: d.prefs.artists ?? op.artists, channels: d.prefs.channels ?? op.channels, regions: d.prefs.regions ?? op.regions, historyOff: d.prefs.historyOff ?? op.historyOff, clearedAt: d.prefs.clearedAt ? cap(d.prefs.clearedAt) : null, updatedAt: cap(d.prefs.updatedAt) }, saves: fix(d.saves), memos: fix(d.memos), lists: fix(d.lists).map(l => ({ ...l, items: fix(l.items) })), history: fix(d.history), shows: fix(d.shows) };
    // 다른 사용자의 메모나 목록 번호를 보내도 그것을 읽거나 바꿀 수 없다.
    for (const [t, k] of [['user_memos', 'memos'], ['user_lists', 'lists']] as const) { const taken = new Set((await c.query(`select id from ${t} where id=any($1::uuid[]) and user_id<>$2`, [mine[k].map(m => m.id), u.id])).rows.map(r => r.id)); if (taken.size) Object.assign(mine, { [k]: (mine[k] as { id: string }[]).filter(m => !taken.has(m.id)) }); }
    const r = mergeLibrary(mine, old, seenAt).library, p = r.prefs, had = (xs: { updatedAt: string }[], key: (x: never) => string) => new Map(xs.map(x => [key(x as never), JSON.stringify(x)])), fresh = <T extends { updatedAt: string }>(now: T[], was: T[], key: (x: T) => string) => { const m = had(was, key as never); return now.filter(x => m.get(key(x)) !== JSON.stringify(x)); };
    await c.query(`insert into user_prefs(user_id,main_instrument,interests,listen_only,updated_at,genres,artists,channels,regions,history_off,cleared_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) on conflict(user_id) do update set main_instrument=$2,interests=$3,listen_only=$4,updated_at=$5,genres=$6,artists=$7,channels=$8,regions=$9,history_off=$10,cleared_at=$11`, [u.id, p.main, p.interests, p.listenOnly, p.updatedAt, p.genres, p.artists, p.channels, p.regions, p.historyOff, p.clearedAt]);
    for (const s of fresh(r.saves, old.saves, s => `${s.kind}:${s.ref}`)) await c.query(`insert into user_saves(user_id,kind,ref,label,status,deleted,updated_at) values($1,$2,$3,$4,$5,$6,$7) on conflict(user_id,kind,ref) do update set label=$4,status=$5,deleted=$6,updated_at=$7`, [u.id, s.kind, s.ref, s.label, s.status, !!s.deleted, s.updatedAt]);
    for (const m of fresh(r.memos, old.memos, m => m.id)) await c.query(`insert into user_memos(id,user_id,kind,ref,body,conflict,deleted,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8) on conflict(id) do update set body=$5,conflict=$6,deleted=$7,updated_at=$8 where user_memos.user_id=$2`, [m.id, u.id, m.kind, m.ref, m.body, m.conflict, !!m.deleted, m.updatedAt]);
    for (const l of fresh(r.lists, old.lists, l => l.id)) await c.query(`insert into user_lists(id,user_id,title,items,copied_from,deleted,updated_at) values($1,$2,$3,$4,$5,$6,$7) on conflict(id) do update set title=$3,items=$4,copied_from=$5,deleted=$6,updated_at=$7,rev=user_lists.rev+1 where user_lists.user_id=$2`, [l.id, u.id, l.title, JSON.stringify(l.items), l.from ?? null, !!l.deleted, l.updatedAt]);
    for (const h of fresh(r.history, old.history, h => h.ref)) await c.query(`insert into user_history(user_id,ref,label,channel,at_sec,dur_sec,list,done,deleted,updated_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict(user_id,ref) do update set label=$3,channel=$4,at_sec=$5,dur_sec=$6,list=$7,done=$8,deleted=$9,updated_at=$10`, [u.id, h.ref, h.label, h.channel, h.at, h.dur, h.list, h.done, !!h.deleted, h.updatedAt]);
    await c.query('delete from user_history where user_id=$1 and not (ref=any($2))', [u.id, r.history.map(h => h.ref)]);
    for (const s of fresh(r.shows, old.shows, s => s.ref)) await c.query(`insert into user_shows(user_id,ref,label,deleted,updated_at) values($1,$2,$3,$4,$5) on conflict(user_id,ref) do update set label=$3,deleted=$4,updated_at=$5`, [u.id, s.ref, s.label, !!s.deleted, s.updatedAt]);
    return { library: r, before: sizeOf(old) };
  });
  return json({ library, seenAt: now, before });
}
