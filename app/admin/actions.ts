'use server';
import { createHash } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/auth.ts';
import { adminSound, storyProblems } from '@/lib/admin.ts';
import { BlocksSchema } from '@/lib/blocks.ts';
import { one, q, tx } from '@/lib/db.ts';
import { parsePlaylistInput, isVideoId } from '@/lib/format.ts';
import { purge } from '@/lib/media-serve.ts';
import { photo } from '@/components/Photo.tsx';
import { TEMPLATES } from '@/lib/templates.ts';
import { applyBatch, makeBatch, readReply, revertBatch } from '@/lib/ai.ts';
import { applyItems, createOfficial, oneEdition, openOfficial, planRestore, proposeAll, proposeOne, revertEdition, syncEdition } from '@/lib/editions.ts';
import { checkApiKey, checkChannel, checkClient, checkGugak, checkKopis, dropCulture, saveCulture, type Check } from '@/lib/connect.ts';
import { env } from '@/lib/env.ts';
import { KEYS, loadKeys, removeKey, saveKey, type KeyName } from '@/lib/keys.ts';
import { dropSecret, getSecret } from '@/lib/seal.ts';
import { setSetting, type Settings } from '@/lib/settings.ts';
import { normKey } from '@/lib/shows.ts';
import { askRun, TASKS } from '@/lib/tasks.ts';
import { addChannel as joinChannel, addVideo, checkVideos, collectAll, collectChannel, parseVideoInput } from '@/lib/videos.ts';
import { planSync, refreshPlaylist, runSync } from '@/lib/youtube.ts';
export type Result = { ok: boolean; message: string; problems?: string[] } | null;
const s = (f: FormData, k: string, max = 2000) => String(f.get(k) ?? '').trim().slice(0, max), list = (v: string) => [...new Set(v.split(',').map(x => x.trim()).filter(Boolean))];
const audit = (actor: string, action: string, target: string, detail: object = {}) => q('insert into audit_log(actor,action,target,detail) values($1,$2,$3,$4)', [actor, action, target, JSON.stringify(detail)]);
/** 모든 관리 작업은 여기서 권한을 다시 확인하고 기록을 남긴다. 화면을 숨기는 것은 권한 확인이 아니다. */
async function act(action: string, target: string, path: string, fn: (actor: string) => Promise<string | Result>, detail: object = {}): Promise<Result> {
  const u = await requireAdmin(), actor = u.nickname ?? `#${u.id}`;
  try { const r = await fn(actor); if (typeof r !== 'string') return r; await audit(actor, action, target, detail); revalidatePath(path); return { ok: true, message: r }; }
  catch (e) { return { ok: false, message: (e as Error).message }; }
}
export async function saveAudio(no: string, _: Result, f: FormData) { return act('audio-edit', no, `/admin/sounds/${no}`, async () => { await q(`update audio set title_edit=nullif($2,''),caption_edit=nullif($3,''),instrument_slug=nullif($4,''),updated_at=now() where audio_no=$1`, [no, s(f, 'title', 200), s(f, 'caption'), s(f, 'instrument', 40)]); return '저장했습니다'; }); }
export async function saveRights(no: string, _: Result, f: FormData) {
  const play = f.get('play') === 'on', proc = f.get('process') === 'on', url = s(f, 'evidence', 500), note = s(f, 'note', 500), lic = s(f, 'license', 40);
  return act('rights', no, `/admin/sounds/${no}`, async actor => {
    if (play && (!/^https?:\/\//.test(url) || !note || !lic)) throw new Error('재생을 허용하려면 이용조건, 근거 주소, 확인한 내용을 모두 적어 주세요');
    await q(`update rights r set license_code=nullif($2,''),license_name=$3,evidence_url=nullif($4,''),evidence_note=$5,allow_play=$6,allow_process=$7,checked_at=now(),checked_by=$8,locked=true from audio a where a.right_id=r.id and a.audio_no=$1`, [no, lic, { KOGL1: '공공누리 제1유형(출처표시)', KOGL2: '공공누리 제2유형(출처표시, 상업적 이용금지)', OWN: '개별 이용허락' }[lic] ?? null, url, note, play, proc, actor]);
    if (proc) await q(`insert into jobs(kind,key) select 'derive',audio_no||':'||left(original_sha256,12) from audio where audio_no=$1 and media_state='original' on conflict(kind,key) do update set state='queued',attempts=0,next_at=now() where jobs.state in('failed','quarantined')`, [no]);
    if (!play) await purge(no); return play ? '이용조건을 기록했습니다' : '재생을 막았습니다. 공개 화면에서도 바로 사라집니다';
  }, { play, proc, lic });
}
export async function setPublish(no: string, _: Result, f: FormData) {
  const to = s(f, 'to', 20), why = s(f, 'reason', 300);
  return act(to === 'published' ? 'publish' : 'withdraw', no, `/admin/sounds/${no}`, async () => {
    if (to === 'published') { const a = (await adminSound(no))?.a; if (!a) throw new Error('없는 음원입니다'); if (a.why) throw new Error(`공개할 수 없습니다. ${a.why}`); await q(`update audio set publish_state='published',withdraw_reason=null,updated_at=now() where audio_no=$1`, [no]); return '공개했습니다'; }
    if (!why) throw new Error('회수하는 이유를 적어 주세요'); await q(`update audio set publish_state='withdrawn',withdraw_reason=$2,updated_at=now() where audio_no=$1`, [no, why]); await purge(no); return '회수했습니다. 검색, 직접 주소, 캐시에서 모두 사라집니다';
  }, { why });
}
export async function saveSegment(id: string, no: string, v: { start: number; end: number; note: string; ok: boolean; reset?: boolean }) {
  return act('segment-edit', id, `/admin/sounds/${no}`, async () => {
    const a = await one('select a.duration from segments s join audio a using(audio_no) where s.segment_id=$1 and a.audio_no=$2', [id, no]); if (!a) throw new Error('없는 구간입니다');
    if (v.reset) { await q('update segments set start_edit=null,end_edit=null,updated_at=now() where segment_id=$1', [id]); return '원본 시각으로 되돌렸습니다'; }
    if (!(v.start >= 0 && v.end > v.start + 0.05 && v.end <= a.duration + 0.05)) throw new Error('시작과 끝을 확인해 주세요. 구간은 음원 길이 안에 있어야 합니다');
    await q(`update segments set start_edit=$2,end_edit=$3,note_edit=nullif($4,''),state=$5,state_reason=case when $5='ok' then null else '운영자가 검토 대기로 둠' end,updated_at=now() where segment_id=$1`, [id, v.start, v.end, v.note.slice(0, 500), v.ok ? 'ok' : 'review']); return '구간을 저장했습니다';
  }, v);
}
export async function retryJob(id: number): Promise<Result> { return act('job-retry', String(id), '/admin', async () => { const r = await q(`update jobs set state='queued',attempts=0,next_at=now(),error=null where id=$1 and state in('failed','quarantined') returning id`, [id]); if (!r.length) throw new Error('이미 처리 중입니다'); return '다시 대기열에 넣었습니다'; }); }

export async function addPlaylist(_: Result, f: FormData): Promise<Result> {
  const id = parsePlaylistInput(s(f, 'url', 300)), slug = s(f, 'slug', 60), title = s(f, 'title', 120); let made = false;
  const r = await act('playlist-add', slug, '/admin/playlists', async () => {
    if (!id) throw new Error('YouTube 재생목록 주소를 붙여 넣어 주세요. list= 값이 들어 있어야 합니다'); if (!/^[a-z0-9-]{3,60}$/.test(slug)) throw new Error('주소 이름은 영문 소문자, 숫자, 붙임표로 적어 주세요'); if (!title) throw new Error('제목을 적어 주세요');
    const x = await q(`insert into playlists(slug,youtube_id,title) values($1,$2,$3) on conflict do nothing returning slug`, [slug, id, title]); if (!x.length) throw new Error('이미 등록한 목록이거나 쓰고 있는 주소 이름입니다'); made = true; return '등록했습니다';
  }); if (made) redirect(`/admin/playlists/${slug}`); return r;
}
export async function savePlaylist(slug: string, _: Result, f: FormData) {
  return act('playlist-edit', slug, `/admin/playlists/${slug}`, async () => { await q(`update playlists set title=$2,blurb=$3,instrument_slugs=$4,genres=$5,moods=$6,sort=$7,managed=$8,genre_slugs=$9,updated_at=now() where slug=$1`, [slug, s(f, 'title', 120) || slug, s(f, 'blurb', 400), f.getAll('instruments').map(String), list(s(f, 'genres')), list(s(f, 'moods')), Number(s(f, 'sort')) || 0, f.get('managed') === 'on', f.getAll('genreSlugs').map(String)]);
    const pick = new Set(f.getAll('featured').map(String)); await q('update playlist_items set featured=(video_id=any($2)) where playlist_slug=$1', [slug, [...pick]]); return '저장했습니다'; });
}
export async function publishPlaylist(slug: string, to: 'published' | 'withdrawn'): Promise<Result> {
  return act(`playlist-${to}`, slug, `/admin/playlists/${slug}`, async () => { const p = await one('select checked_at,verify_method,last_error,instrument_slugs,genre_slugs from playlists where slug=$1', [slug]); if (!p) throw new Error('없는 목록입니다');
    if (to === 'published') { if (!p.checked_at) throw new Error('공개할 수 없습니다. 목록이 실제로 열리는지 아직 확인하지 않았습니다'); if (!p.instrument_slugs.length && !p.genre_slugs.length) throw new Error('공개할 수 없습니다. 갈래나 악기를 하나 이상 골라 주세요'); }
    await q('update playlists set state=$2,updated_at=now() where slug=$1', [slug, to]); return to === 'published' ? '공개했습니다' : '내렸습니다'; });
}
/** API 키가 없을 때 운영자가 직접 열어 보고 확인했다고 적는다. 곡 정보는 만들어 내지 않는다. */
export async function confirmPlaylist(slug: string): Promise<Result> { return act('playlist-confirm', slug, `/admin/playlists/${slug}`, async actor => { await q(`update playlists set checked_at=now(),verify_method=$2,last_error=null where slug=$1`, [slug, `${actor}이 직접 열어 확인`]); return '직접 확인한 것으로 적었습니다'; }); }
export async function refreshList(slug: string): Promise<Result> { return act('playlist-refresh', slug, `/admin/playlists/${slug}`, async () => { const r = await refreshPlaylist(slug); return `${r.items}곡을 확인했습니다. 볼 수 없는 영상 ${r.unavailable}곡`; }); }
export async function makePlan(slug: string, _: Result, f: FormData) {
  const ids = s(f, 'order', 20000).split(/\s+/).filter(Boolean).map(x => { if (isVideoId(x)) return x; try { const u = new URL(x); return u.searchParams.get('v') ?? u.pathname.slice(1); } catch { return x; } });
  return act('sync-plan', slug, `/admin/playlists/${slug}`, async () => { await planSync(slug, ids); return '바뀔 내용을 계산했습니다. 아직 YouTube에는 반영하지 않았습니다'; }, { count: ids.length });
}
export async function approveSync(id: number, slug: string): Promise<Result> {
  return act('sync-approve', `${slug}#${id}`, `/admin/playlists/${slug}`, async actor => { const r = await q(`update sync_runs set state='approved',approved_by=$2,updated_at=now() where id=$1 and state='planned' and not exists(select 1 from sync_runs o where o.playlist_slug=sync_runs.playlist_slug and o.state in('approved','running','paused')) returning id`, [id, actor]); if (!r.length) throw new Error('이미 실행 중인 동기화가 있습니다');
    const x = await runSync(id); return x.state === 'done' ? `YouTube에 ${x.done}가지를 반영했습니다` : { ok: false, message: x.error ?? '멈췄습니다' }; });
}
export async function resumeSync(id: number, slug: string): Promise<Result> { return act('sync-resume', `${slug}#${id}`, `/admin/playlists/${slug}`, async () => { const x = await runSync(id); return x.state === 'done' ? '마저 반영했습니다' : { ok: false, message: x.error ?? '멈췄습니다' }; }); }
export async function cancelSync(id: number, slug: string): Promise<Result> { return act('sync-cancel', `${slug}#${id}`, `/admin/playlists/${slug}`, async () => { await q(`update sync_runs set state='cancelled',updated_at=now() where id=$1 and state in('planned','paused','conflict')`, [id]); return '그만두었습니다'; }); }

export async function savePair(id: number | null, v: { title: string; note: string; a: string; b: string; state: string; sort: number }): Promise<Result> {
  return act('pair', String(id ?? 'new'), '/admin/pairs', async () => { if (!v.title.trim()) throw new Error('제목을 적어 주세요'); if (!v.a || !v.b || v.a === v.b) throw new Error('서로 다른 소리 둘을 골라 주세요');
    const ok = await q(`select s.segment_id,p.instrument_slug from segments s join playable p using(audio_no) where s.segment_id=any($1) and s.state='ok'`, [[v.a, v.b]]); if (v.state === 'published' && ok.length < 2) throw new Error('공개할 수 없는 소리가 들어 있습니다'); const inst = ok.find(x => x.segment_id === v.a)?.instrument_slug; if (!inst) throw new Error('A 소리를 다시 골라 주세요');
    const p = [v.title.trim().slice(0, 80), v.note.trim().slice(0, 300), inst, v.a, v.b, v.state === 'published' ? 'published' : 'draft', v.sort | 0];
    if (id) await q('update pairs set title=$1,note=$2,instrument_slug=$3,segment_a=$4,segment_b=$5,state=$6,sort=$7,updated_at=now() where id=$8', [...p, id]); else await q('insert into pairs(title,note,instrument_slug,segment_a,segment_b,state,sort) values($1,$2,$3,$4,$5,$6,$7)', p); return '저장했습니다'; });
}

export async function newStory(_: Result, f: FormData): Promise<Result> {
  const slug = s(f, 'slug', 60), title = s(f, 'title', 120); let made = false;
  const r = await act('story-new', slug, '/admin/stories', async actor => { if (!/^[a-z0-9-]{3,60}$/.test(slug)) throw new Error('주소 이름은 영문 소문자, 숫자, 붙임표로 적어 주세요'); if (!title) throw new Error('제목을 적어 주세요');
    await tx(async c => { const x = await c.query(`insert into stories(slug,title,photo) values($1,$2,'pyeonjong') on conflict do nothing returning slug`, [slug, title]); if (!x.rowCount) throw new Error('이미 쓰고 있는 주소 이름입니다'); await c.query(`insert into story_versions(slug,version,title,dek,blocks,author,photo) values($1,1,$2,'',$4,$3,'pyeonjong')`, [slug, title, actor, JSON.stringify(TEMPLATES.find(x => x.key === s(f, 'template', 20))?.blocks ?? [])]); }); made = true; return '만들었습니다'; });
  if (made) redirect(`/admin/stories/${slug}`); return r;
}
export interface Draft { title: string; dek: string; photo: string; instruments: string[]; sort: number; blocks: unknown }
/** 발행본은 건드리지 않고 초안 버전에만 쓴다. 다른 창이 먼저 저장했으면 덮어쓰지 않는다. */
export async function saveDraft(slug: string, base: string, d: Draft, keep = false): Promise<{ ok: boolean; message: string; stamp?: string; version?: number }> {
  const u = await requireAdmin(), actor = u.nickname ?? `#${u.id}`, b = BlocksSchema.safeParse(d.blocks); if (!b.success) return { ok: false, message: `본문을 확인해 주세요. ${b.error.issues[0].path.join(' ')} ${b.error.issues[0].message}` };
  try { const r = await tx(async c => {
    const s0 = (await c.query('select * from stories where slug=$1 for update', [slug])).rows[0]; if (!s0) throw new Error('없는 글입니다'); if (s0.updated_at.toISOString() !== base) throw new Error('다른 창에서 먼저 저장했습니다. 새로 고친 뒤 이어 써 주세요. 지금 쓴 글은 이 기기에 남아 있습니다');
    const cur = (await c.query('select kept from story_versions where slug=$1 and version=$2', [slug, s0.version])).rows[0], fresh = s0.version === s0.published_version || cur?.kept, v = fresh ? (await c.query('select max(version)+1 n from story_versions where slug=$1', [slug])).rows[0].n : s0.version;
    await c.query(`insert into story_versions(slug,version,title,dek,blocks,author,kept,photo,instrument_slugs) values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(slug,version) do update set title=$3,dek=$4,blocks=$5,author=$6,kept=$7,photo=$8,instrument_slugs=$9,created_at=now()`, [slug, v, d.title.slice(0, 120), d.dek.slice(0, 300), JSON.stringify(b.data), actor, keep, d.photo, d.instruments]);
    const t = (await c.query(`update stories set title=$2,dek=$3,sort=$4,version=$5,updated_at=date_trunc('milliseconds',clock_timestamp()) where slug=$1 returning updated_at`, [slug, d.title.slice(0, 120), d.dek.slice(0, 300), d.sort | 0, v])).rows[0]; return { stamp: t.updated_at.toISOString() as string, version: v as number };
  }); if (keep) await audit(actor, 'story-keep', slug, { version: r.version }); return { ok: true, message: keep ? `${r.version}번째 판으로 남겼습니다` : '저장됨', ...r }; } catch (e) { return { ok: false, message: (e as Error).message }; }
}
export async function checkStory(slug: string): Promise<string[]> { await requireAdmin(); const r = await one(`select v.title,v.dek,v.blocks,v.photo from stories s join story_versions v on v.slug=s.slug and v.version=s.version where s.slug=$1`, [slug]); return r ? storyProblems({ ...r, photo: r.photo && photo(r.photo) ? r.photo : null }) : ['없는 글입니다']; }
/** at 을 주면 그 시각부터 보인다. 이미 지난 시각은 받지 않는다. */
export async function publishStory(slug: string, at?: string): Promise<Result> { return act(at ? 'story-schedule' : 'story-publish', slug, `/admin/stories/${slug}`, async () => { const when = at ? new Date(`${at}:00+09:00`) : null; if (when && !(when.getTime() > Date.now())) return { ok: false, message: '지금보다 뒤의 시각을 골라 주세요' }; const p = await checkStory(slug); if (p.length) return { ok: false, message: '아직 발행할 수 없습니다', problems: p }; await q(`update stories s set state='published',published_version=v.version,photo=v.photo,instrument_slugs=v.instrument_slugs,published_at=coalesce($2,case when s.published_at<=now() then s.published_at end,now()) from story_versions v where s.slug=$1 and v.slug=s.slug and v.version=s.version`, [slug, when]); return when ? `${when.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'long', timeStyle: 'short' })}에 보이도록 예약했습니다` : '발행했습니다'; }); }
export async function withdrawStory(slug: string): Promise<Result> { return act('story-withdraw', slug, `/admin/stories/${slug}`, async () => { await q(`update stories set state='withdrawn' where slug=$1`, [slug]); return '글을 내렸습니다. 주소로 들어와도 보이지 않습니다'; }); }
export async function restoreStory(slug: string, version: number): Promise<Result> { return act('story-restore', slug, `/admin/stories/${slug}`, async actor => { await tx(async c => { const o = (await c.query('select * from story_versions where slug=$1 and version=$2', [slug, version])).rows[0]; if (!o) throw new Error('없는 판입니다'); await c.query('select 1 from stories where slug=$1 for update', [slug]); const n = (await c.query('select max(version)+1 n from story_versions where slug=$1', [slug])).rows[0].n; await c.query('update story_versions set kept=true where slug=$1 and version=(select version from stories where slug=$1)', [slug]); await c.query('insert into story_versions(slug,version,title,dek,blocks,author,photo,instrument_slugs) values($1,$2,$3,$4,$5,$6,$7,$8)', [slug, n, o.title, o.dek, JSON.stringify(o.blocks), actor, o.photo, o.instrument_slugs]); await c.query(`update stories set title=$2,dek=$3,version=$4,updated_at=date_trunc('milliseconds',clock_timestamp()) where slug=$1`, [slug, o.title, o.dek, n]); }); return `${version}번째 판을 새 초안으로 가져왔습니다`; }, { version }); }

/* ── 영상, 채널, 공연 ── */
const clean = (v: FormDataEntryValue[]) => [...new Set(v.map(String).filter(x => /^[a-z-]{2,20}$/.test(x)))].slice(0, 20);
/** 한 줄에 하나씩 여러 채널을 한 번에 등록한다. 잘못된 줄은 그 이유를 따로 알려 준다. */
export async function addChannel(_: Result, f: FormData): Promise<Result> {
  const raw = s(f, 'url', 8000).split(/\s*\n\s*/).filter(Boolean).slice(0, 50), role = ['own', 'trusted', 'watch'].find(r => r === s(f, 'role', 10)) as 'own' | 'trusted' | 'watch' | undefined, title = raw.length === 1 ? s(f, 'title', 120) : '';
  return act('channel-add', raw.length === 1 ? raw[0].slice(0, 60) : `${raw.length}곳`, '/admin/videos', async () => { if (!raw.length) throw new Error('채널 주소를 넣어 주세요'); const bad: string[] = []; let n = 0, had = 0; for (const u of raw) { try { if ((await joinChannel(u, role, title || undefined)).added) n++; else had++; } catch (e) { bad.push((e as Error).message); } }
    const m = `${n}곳을 등록했습니다.${had ? ` ${had}곳은 이미 있었습니다.` : ''} 새 영상은 3시간 안에 저절로 찾습니다`; return bad.length ? { ok: n > 0, message: m, problems: bad } : m; });
}
export async function saveChannel(id: string, _: Result, f: FormData): Promise<Result> {
  const role = s(f, 'role', 10), auto = f.get('auto') === 'on'; return act('channel-edit', id, '/admin/videos', async () => { if (!['own', 'trusted', 'watch'].includes(role)) throw new Error('채널 구분을 골라 주세요'); if (auto && role === 'watch') throw new Error('자동 게시는 공식 채널이나 믿는 채널에만 켤 수 있습니다'); if (role === 'own' && env.youtubeChannelId && id !== env.youtubeChannelId) throw new Error('서버에 정해 둔 공식 채널과 다른 채널입니다');
    await q('update channels set role=$2,auto_publish=$3,enabled=true,instrument_slugs=$4,genre_slugs=$5 where channel_id=$1', [id, role, auto, clean(f.getAll('instruments')), clean(f.getAll('genres'))]); return auto ? '저장했습니다. 조건에 맞는 새 영상은 저절로 공개됩니다' : '저장했습니다'; }, { role, auto });
}
/** 고른 후보를 한꺼번에 공개하거나 제외한다. 공개 조건은 하나씩 할 때와 같다. */
export async function decideVideos(_: Result, f: FormData): Promise<Result> {
  const to = s(f, 'to', 12), ids = f.getAll('ids').map(String).filter(isVideoId).slice(0, 100); return act(`videos-${to}`, `${ids.length}편`, '/admin/videos', async actor => { if (!ids.length) throw new Error('영상을 골라 주세요'); if (!['published', 'excluded'].includes(to)) throw new Error('알 수 없는 상태입니다');
    if (to === 'excluded') { await q(`update videos set state='excluded',decided_at=now(),decided_by=$2,updated_at=now() where video_id=any($1) and state='candidate'`, [ids, actor]); return `${ids.length}편을 제외했습니다`; }
    const need = (await q(`select video_id from videos where video_id=any($1) and availability<>'ok'`, [ids])).map(r => r.video_id); if (need.length) await checkVideos(need);
    const ok = await q(`update videos set state='published',tagged_by='editor',hold_reason=null,decided_at=now(),decided_by=$2,updated_at=now() where video_id=any($1) and state='candidate' and availability='ok' and (cardinality(instrument_slugs)>0 or cardinality(genre_slugs)>0) returning video_id`, [ids, actor]), left = ids.length - ok.length;
    return left ? { ok: ok.length > 0, message: `${ok.length}편을 공개했습니다`, problems: [`${left}편은 열리지 않거나 갈래와 악기가 비어 있어 남겨 두었습니다`] } : `${ok.length}편을 공개했습니다`; }, { ids });
}
export async function toggleChannel(id: string, on: boolean): Promise<Result> { return act(on ? 'channel-on' : 'channel-off', id, '/admin/videos', async () => { await q('update channels set enabled=$2 where channel_id=$1', [id, on]); return on ? '다시 살펴봅니다' : '새 영상을 더 찾지 않습니다'; }); }
export async function findVideos(id?: string): Promise<Result> { return act('channel-collect', id ?? '모든 채널', '/admin/videos', async () => { if (id) return `새 후보 ${await collectChannel(id)}편을 찾았습니다`; const r = await collectAll(); return r.failed.length ? { ok: false, message: `새 후보 ${r.found}편. 읽지 못한 채널이 있습니다`, problems: r.failed } : `새 후보 ${r.found}편을 찾았습니다`; }); }
export async function recheckVideos(id?: string): Promise<Result> { return act('video-check', id ?? '모두', '/admin/videos', async () => { const r = await checkVideos(id ? [id] : undefined); if (r.error) return { ok: false, message: `${r.checked}편을 확인하고 멈췄습니다. ${r.error}. 지난 상태는 그대로 둡니다` }; return r.checked ? `${r.checked}편을 확인했습니다. 열리지 않는 영상 ${r.gone}편` : '다시 볼 때가 된 영상이 없습니다'; }); }
export async function newVideo(_: Result, f: FormData): Promise<Result> { const id = parseVideoInput(s(f, 'url', 300)); return act('video-add', id ?? '', '/admin/videos', async () => { if (!id) throw new Error('YouTube 영상 주소를 넣어 주세요'); await addVideo(id); return '후보에 넣었습니다'; }); }
/** 저장과 공개 결정을 한 번에 받는다. 공개는 열리는 영상이고 갈래나 악기가 정해졌을 때만 된다. */
export async function saveVideo(id: string, _: Result, f: FormData): Promise<Result> {
  const to = s(f, 'to', 12) as 'save' | 'published' | 'excluded' | 'candidate' | 'withdrawn', inst = clean(f.getAll('instruments')), gen = clean(f.getAll('genres'));
  return act(to === 'save' ? 'video-edit' : `video-${to}`, id, '/admin/videos', async actor => {
    const v = await one('select availability,state from videos where video_id=$1', [id]); if (!v) throw new Error('없는 영상입니다');
    await q(`update videos set title_edit=nullif($2,''),note=nullif($3,''),instrument_slugs=$4,genre_slugs=$5,moods=$6,form=nullif($7,''),kind=nullif($8,''),pick=$9,editor_note=nullif($10,''),tagged_by=case when $11 or instrument_slugs<>$4 or genre_slugs<>$5 then 'editor' else tagged_by end,updated_at=now() where video_id=$1`, [id, s(f, 'title', 160), s(f, 'note', 400), inst, gen, f.getAll('moods').map(String).slice(0, 6), s(f, 'form', 20), s(f, 'kind', 20), f.get('pick') === 'on', s(f, 'memo', 300), to === 'published']);
    if (to === 'save') return '저장했습니다'; if (!['published', 'excluded', 'candidate', 'withdrawn'].includes(to)) throw new Error('알 수 없는 상태입니다');
    if (to === 'published') { if (!inst.length && !gen.length) throw new Error('고친 내용은 저장했습니다. 공개하려면 갈래나 악기를 하나 이상 골라 주세요'); if (v.availability !== 'ok') { const r = await checkVideos([id]); if (r.error) throw new Error(`고친 내용은 저장했습니다. ${r.error}. 열리는지 확인한 뒤 공개할 수 있습니다`); if (r.gone) throw new Error('이 영상은 지금 열리지 않아 공개할 수 없습니다'); } }
    await q('update videos set state=$2,hold_reason=null,decided_at=now(),decided_by=$3 where video_id=$1', [id, to, actor]); return { published: '공개했습니다', excluded: '제외했습니다. 다시 후보로 올라오지 않습니다', candidate: '후보로 되돌렸습니다', withdrawn: '공개 화면에서 내렸습니다' }[to];
  });
}
export async function saveShow(id: number | null, _: Result, f: FormData): Promise<Result> {
  const to = s(f, 'to', 12), url = s(f, 'url', 500), at = s(f, 'at', 20), title = s(f, 'title', 160), host = s(f, 'host', 80), venue = s(f, 'venue', 80), region = s(f, 'region', 20);
  return act(`show-${to || 'save'}`, String(id ?? 'new'), '/admin/performances', async () => {
    if (to === 'withdrawn' && id) { await q(`update performances set state='withdrawn',updated_at=now() where id=$1`, [id]); return '내렸습니다'; }
    if (!title || !venue || !region || !host) throw new Error('제목, 장소, 지역, 주최를 모두 적어 주세요'); if (!/^https:\/\//.test(url)) throw new Error('확인한 공식 안내 주소를 https로 적어 주세요'); const d = new Date(`${at}:00+09:00`); if (Number.isNaN(d.getTime())) throw new Error('날짜와 시각을 골라 주세요');
    const p = [title, d, venue, region, host, s(f, 'price', 120) || null, url, s(f, 'note', 300) || null, clean(f.getAll('instruments')), clean(f.getAll('genres')), to === 'published' ? 'published' : 'draft', s(f, 'artists', 400).split(',').map(x => x.trim()).filter(Boolean).slice(0, 30), s(f, 'free', 4) === 'yes' ? true : s(f, 'free', 4) === 'no' ? false : null, ['scheduled', 'cancelled', 'postponed'].includes(s(f, 'status', 12)) ? s(f, 'status', 12) : 'scheduled', normKey(title, venue, d)];
    if (id) await q(`update performances set title=$1,starts_at=$2,venue=$3,region=$4,host=$5,price=$6,url=$7,note=$8,instrument_slugs=$9,genre_slugs=$10,state=$11,artists=$12,free=$13,status=$14,norm_key=$15,locked=true,time_known=true,checked_at=now(),updated_at=now() where id=$16`, [...p, id]);
    else await q(`insert into performances(title,starts_at,venue,region,host,price,url,note,instrument_slugs,genre_slugs,state,artists,free,status,norm_key,source,external_id,checked_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,'운영자가 공식 안내에서 확인',$16,now())`, [...p, createHash('sha256').update(`${url} ${d.toISOString()} ${title}`).digest('hex').slice(0, 32)]); return to === 'published' ? '확인한 일정으로 공개했습니다' : '초안으로 저장했습니다'; });
}
/** 비슷한 공연 두 건이 같은 공연인지 사람이 정한다. */
export async function settleTwin(id: number, same: boolean): Promise<Result> { return act(same ? 'show-same' : 'show-differ', String(id), '/admin/performances', async () => { const r = await q(same ? `update performances set dup_of=dup_ask,dup_ask=null,locked=true,updated_at=now() where id=$1 and dup_ask is not null returning 1` : `update performances set dup_ask=null,locked=true,state='published',updated_at=now() where id=$1 and dup_ask is not null returning 1`, [id]); if (!r.length) throw new Error('이미 정한 공연입니다'); return same ? '하나로 합쳤습니다. 먼저 있던 공연만 보입니다' : '서로 다른 공연으로 공개했습니다'; }); }

/* ── 자동화 ── */
const num = (f: FormData, k: string) => Number(s(f, k, 12));
export async function saveSetting(key: keyof Settings, _: Result, f: FormData): Promise<Result> {
  const on = f.get('on') === 'on', v: Record<keyof Settings, object> = { autoPublish: { on, minSec: num(f, 'minSec'), maxSec: num(f, 'maxSec'), perDay: num(f, 'perDay'), block: list(s(f, 'block', 3000)) }, youtubeWrite: { on, maxOps: num(f, 'maxOps') }, budget: { units: num(f, 'units'), search: num(f, 'search') }, ai: { mode: s(f, 'mode', 8), dailyCalls: num(f, 'dailyCalls'), dailyTokens: num(f, 'dailyTokens'), fails: 0 }, alerts: { on } };
  return act('setting', key, '/admin/automation', async actor => { await setSetting(key, v[key] as never, actor); return '저장했습니다'; }, v[key] as object);
}
export async function runTask(name: string): Promise<Result> { return act('task-run', name, '/admin/automation', async actor => { if (!TASKS[name]) throw new Error('없는 작업입니다'); if (!(await askRun(name, actor)).length) throw new Error('멈춘 작업입니다. 먼저 켜 주세요'); return '곧 실행합니다. 일 분 안에 결과가 여기에 나옵니다'; }); }
export async function toggleTask(name: string, on: boolean): Promise<Result> { return act(on ? 'task-on' : 'task-off', name, '/admin/automation', async () => { await q('update tasks set enabled=$2,fails=0 where name=$1', [name, on]); return on ? '다시 켰습니다' : '멈췄습니다. 다른 작업은 그대로 돕니다'; }); }
export async function saveTerms(_: Result, f: FormData): Promise<Result> { const t = [...new Set(s(f, 'terms', 3000).split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 60); return act('search-terms', `${t.length}개`, '/admin/automation', () => tx(async c => { await c.query('delete from search_terms where not term=any($1)', [t]); for (const x of t) await c.query('insert into search_terms(term) values($1) on conflict do nothing', [x]); return `${t.length}개를 저장했습니다`; })); }

/* ── 편성 목록과 공식 채널 ── */
const E = (slug: string) => `/admin/youtube/${slug}`;
export async function saveEdition(slug: string, _: Result, f: FormData): Promise<Result> {
  return act('edition-edit', slug, E(slug), async actor => { const ids = (k: string) => s(f, k, 20000).split(/\s+/).filter(Boolean).map(x => parseVideoInput(x) ?? ''), pinned = ids('pinned'), excluded = ids('excluded'); if ([...pinned, ...excluded].includes('')) throw new Error('영상 주소를 확인해 주세요'); const min = num(f, 'min'), max = num(f, 'max'); if (!(min >= 1 && max >= min && max <= 100)) throw new Error('편수는 1편부터 100편 사이로 적어 주세요');
    await q('update editions set title=$2,blurb=$3,pinned=$4,excluded=$5,auto_web=$6,auto_sync=$7,min_items=$8,max_items=$9,updated_by=$10 where slug=$1', [slug, s(f, 'title', 80) || slug, s(f, 'blurb', 300), pinned, excluded, f.get('autoWeb') === 'on', f.get('autoSync') === 'on', min, max, actor]); return await proposeOne(slug) ? '저장했습니다. 바뀐 구성을 변경안에서 확인하세요' : '저장했습니다'; });
}
export async function setEdition(slug: string, to: 'published' | 'withdrawn' | 'draft'): Promise<Result> { return act(`edition-${to}`, slug, E(slug), async () => { const e = await oneEdition(slug); if (!e) throw new Error('없는 편성입니다'); if (to === 'published' && e.items.length < e.min_items) throw new Error(`영상이 ${e.min_items}편 이상이어야 공개할 수 있습니다. 지금 ${e.items.length}편입니다`); await q('update editions set state=$2,updated_at=now() where slug=$1', [slug, to]); return to === 'published' ? '공개했습니다' : to === 'withdrawn' ? '웹에서 내렸습니다. 공식 YouTube 목록은 그대로입니다' : '초안으로 돌렸습니다'; }); }
export async function applyEdition(slug: string, stamp: string): Promise<Result> { return act('edition-apply', slug, E(slug), async actor => { const e = await oneEdition(slug); if (!e?.proposed || e.proposed_at?.toISOString() !== stamp) throw new Error('그사이 변경안이 바뀌었습니다. 다시 확인해 주세요'); await applyItems(slug, e.proposed, actor, true); return '웹 목록에 반영했습니다. 공식 YouTube 목록은 따로 승인합니다'; }); }
export async function restoreEdition(slug: string, version: number): Promise<Result> { return act('edition-restore', slug, E(slug), async actor => { await revertEdition(slug, version, actor); return `${version}번째 구성으로 되돌렸습니다. 다음 월요일에 다시 바뀌지 않게 하려면 자동 반영을 꺼 주세요`; }, { version }); }
export async function proposeNow(): Promise<Result> { return act('edition-propose', '모두', '/admin/youtube', async () => { const r = await proposeAll(); return `${r.looked}개를 살펴 ${r.applied}개를 반영하고 ${r.proposed}개의 변경안을 만들었습니다. 편수가 모자란 목록 ${r.short}개`; }); }
export async function makeOfficial(slug: string): Promise<Result> { return act('official-create', slug, E(slug), async () => { const r = await createOfficial(slug); return r.found ? '전에 만든 비공개 목록을 찾아 이었습니다' : '공식 채널에 비공개 목록을 만들었습니다. 영상을 넣은 뒤 공개하세요'; }); }
export async function planOfficial(slug: string): Promise<Result> { return act('official-plan', slug, E(slug), async () => { const r = await syncEdition(slug, 0); return r === 'same' ? '공식 목록이 이미 같은 구성입니다' : '바뀔 내용을 계산했습니다. 승인하기 전에는 YouTube에 쓰지 않습니다'; }); }
export async function officialPrivacy(slug: string, to: 'public' | 'unlisted' | 'private'): Promise<Result> { return act(`official-${to}`, slug, E(slug), async () => { await openOfficial(slug, to); return { public: '공식 목록을 공개했습니다. 웹에도 YouTube 단추가 나옵니다', unlisted: '일부 공개로 바꿨습니다', private: '비공개로 바꿨습니다' }[to]; }); }
export async function undoSync(run: number, slug: string): Promise<Result> { return act('official-undo', `${slug}#${run}`, E(slug), async () => { await planRestore(run); return '되돌릴 내용을 계산했습니다. 승인하면 반영합니다'; }); }
export async function disconnectYouTube(): Promise<Result> { return act('youtube-disconnect', '공식 채널', '/admin/youtube', async () => { const t = await getSecret('youtube').catch(() => null); let gone = !t; if (t) gone = await fetch(env.youtubeRevokeUrl, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token: t }), signal: AbortSignal.timeout(10_000) }).then(r => r.ok || r.status === 400, () => false); await dropSecret('youtube'); return gone ? '연결을 끊고 권한도 돌려주었습니다' : '여기 저장한 연결은 지웠습니다. Google 계정의 보안 화면에서 이 앱의 권한도 지워 주세요'; }); }

/* ── AI 분류 ── */
export async function newBatch(_: Result, f: FormData): Promise<Result> { return act('ai-export', '묶음', '/admin/ai', async actor => { const r = await makeBatch('file', actor, num(f, 'size') || 20); return `${r.candidates.length}편을 묶음 ${r.batchId}에 담았습니다. 아래에서 내려받으세요`; }); }
export async function readBatch(id: string, _: Result, f: FormData): Promise<Result> { const file = f.get('file'), raw = file instanceof File && file.size ? file.size > 200_000 ? ' '.repeat(200_001) : await file.text() : String(f.get('json') ?? '').slice(0, 200_001); return act('ai-check', id, '/admin/ai', async () => { if (!raw.trim()) throw new Error('응답 JSON을 붙여 넣거나 파일을 골라 주세요'); const r = await readReply(id, raw); return r.head.length ? { ok: false, message: '이 응답은 적용할 수 없습니다', problems: r.head } : `쓸 수 있는 줄 ${r.valid}개, 고칠 줄 ${r.invalid}개입니다. 확인하고 적용해 주세요`; }); }
export async function useBatch(id: string, _: Result, f: FormData): Promise<Result> { const ids = f.getAll('ids').map(String); return act('ai-use', id, '/admin/ai', async actor => { if (!ids.length) throw new Error('적용할 줄을 골라 주세요'); const r = await applyBatch(id, ids, actor); return `${r.applied}편에 적용했습니다.${r.stale ? ` ${r.stale}편은 그사이 편집해 건너뛰었습니다.` : ''} 공개 상태는 그대로입니다`; }); }
export async function undoBatch(id: string): Promise<Result> { return act('ai-undo', id, '/admin/ai', async actor => { const r = await revertBatch(id, actor); return `${r.reverted}편을 전 상태로 되돌렸습니다.${r.kept ? ` 그 뒤 직접 고친 ${r.kept}편은 그대로 두었습니다.` : ''}`; }); }

/* ── 연결. 키 값은 기록과 답에 담지 않는다. ── */
const told = (c: Check, next: string) => 'ok' in c ? `${c.ok}. ${next}` : `저장했습니다. ${c.later}.`, raw = (f: FormData, k: string) => s(f, k, 500).replace(/\s+/g, '');
export async function saveYouTubeKey(_: Result, f: FormData) { return act('key-save', 'YOUTUBE_API_KEY', '/admin/keys', async by => { const k = raw(f, 'key'); if (k.length < 8) throw new Error('API 키를 넣어 주세요'); const c = await checkApiKey(k); await saveKey('YOUTUBE_API_KEY', k, by); await askRun('check', by); return told(c, '곧 영상 길이와 재생 상태를 다시 확인합니다'); }); }
export async function saveChannelId(_: Result, f: FormData) { return act('key-save', 'YOUTUBE_CHANNEL_ID', '/admin/keys', async by => { const k = raw(f, 'key').replace(/^https:\/\/(www\.)?youtube\.com\/channel\//, '').replace(/[/?].*$/, ''), c = await checkChannel(k); await saveKey('YOUTUBE_CHANNEL_ID', k, by); return told(c, '공식 채널로 정했습니다'); }); }
export async function saveClient(_: Result, f: FormData) { return act('key-save', 'YOUTUBE_OAUTH_CLIENT', '/admin/keys', async by => { const id = raw(f, 'id'), secret = raw(f, 'secret'); if (!id || !secret) throw new Error('클라이언트 ID와 보안 비밀을 함께 넣어 주세요'); const c = await checkClient(id, secret); await saveKey('YOUTUBE_OAUTH_CLIENT_ID', id, by); await saveKey('YOUTUBE_OAUTH_CLIENT_SECRET', secret, by); return told(c, '이제 공식 채널을 연결할 수 있습니다'); }); }
export async function saveKopis(_: Result, f: FormData) { return act('key-save', 'KOPIS_API_KEY', '/admin/keys', async by => { const k = raw(f, 'key'); if (k.length < 8) throw new Error('서비스키를 넣어 주세요'); const c = await checkKopis(k); await saveKey('KOPIS_API_KEY', k, by); await askRun('shows', by); return told(c, '곧 전국 공연을 모읍니다'); }); }
export async function saveGugak(_: Result, f: FormData) { return act('key-save', 'GUGAK_API_KEY', '/admin/keys', async by => { await loadKeys(true); const typed = raw(f, 'key'), k = typed || env.gugakApiKey, u = s(f, 'url', 500); if (k.length < 8) throw new Error('서비스키를 넣어 주세요'); const { check, url } = await checkGugak(k, u); if (typed) await saveKey('GUGAK_API_KEY', typed, by); if (url) await saveKey('GUGAK_API_LIST_URL', url, by); await askRun('music', by); return told(check, '곧 바뀐 음원이 있는지 확인합니다. 새 음원은 이용조건을 확인하기 전에는 공개하지 않습니다'); }); }
export async function dropKeys(names: string[]) { return act('key-delete', names.join(','), '/admin/keys', async () => { for (const n of names) if ((KEYS as readonly string[]).includes(n)) await removeKey(n as KeyName); return '지웠습니다'; }); }
export async function saveCultureKey(id: string | null, _: Result, f: FormData) { let problems: string[] = []; const r = await act('culture-save', id ?? '새 연결', '/admin/keys', async by => { const x = await saveCulture(id, { label: s(f, 'label', 40), key: raw(f, 'key'), url: s(f, 'url', 500) }, by); problems = x.problems; await askRun('shows', by); return x.message; }); return r && { ...r, problems: problems.length ? problems : undefined }; }
export async function dropCultureKey(id: string) { return act('culture-delete', id, '/admin/keys', async () => { await dropCulture(id); return '지웠습니다. 이미 모은 공연은 남아 있습니다'; }); }
