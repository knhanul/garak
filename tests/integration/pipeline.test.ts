import { execFileSync } from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { adminSound, storyProblems } from '../../lib/admin.ts';
import { getClips, getPlaylist, searchClips } from '../../lib/data.ts';
import { one, pool, q } from '../../lib/db.ts';
import { env } from '../../lib/env.ts';
import { purge, serve } from '../../lib/media-serve.ts';
import { expireStale, planSync, refreshPlaylist, runSync } from '../../lib/youtube.ts';
import { nasPath } from '../../worker/files.ts';
import { fileSource } from '../../worker/zip.ts';
import { syncApi } from '../../worker/gugak-api.ts';
import { importList, ingestFolder, ingestPackage, runJobs } from '../../worker/ingest.ts';
import { loadFixture, no, resetDb, seg, SPECS, tone, wav, writeFixture } from '../helpers/fixture.ts';
import { startMock, type Mock } from '../mock/server.ts';
import { setSetting } from '../../lib/settings.ts';
let mock: Mock, dir: string;
const get = (n: number, kind: 'opus' | 'aac' | 'analysis' = 'opus', h: Record<string, string> = {}) => serve(new Request('http://x/', { headers: h }), no(n), kind);
beforeAll(async () => { dir = path.join(process.env.TEST_DIR!, 'in'); await resetDb(); await loadFixture(dir); mock = await startMock(); Object.assign(process.env, { YOUTUBE_API_KEY: 'test-key', YOUTUBE_API_BASE: `${mock.url}/youtube/v3`, YOUTUBE_TOKEN_URL: `${mock.url}/token`, YOUTUBE_OAUTH_CLIENT_ID: 'i', YOUTUBE_OAUTH_CLIENT_SECRET: 's', YOUTUBE_OAUTH_REFRESH_TOKEN: 'r', GUGAK_API_KEY: 'test%2Bkey%2F%3D', GUGAK_API_BASE: `${mock.url}/gugak` }); });
afterAll(async () => { await mock.close(); await pool.end(); await fs.rm(process.env.TEST_DIR!, { recursive: true, force: true }); });

describe('수집', () => {
  it('제1유형만 공개하고 제2유형은 변환도 하지 않는다', async () => { expect((await one('select count(*) n from playable')).n).toBe(6); expect((await one('select media_state,publish_state from audio where audio_no=$1', [no(7)]))).toEqual({ media_state: 'original', publish_state: 'held' }); });
  it('변환본이 원본 시각과 2ms 안에서 맞는다', async () => { for (const f of await q(`select offset_ms from audio_files where kind in('opus','aac')`)) expect(Math.abs(f.offset_ms)).toBeLessThanOrEqual(2); });
  it('같은 묶음을 다시 넣어도 늘지 않고 편집값을 지킨다', async () => {
    const count = () => one('select (select count(*) from audio) a,(select count(*) from segments) s,(select count(*) from audio_files) f,(select count(*) from jobs) j,(select count(*) from rights) r'); const before = await count();
    await q(`update audio set title_edit='고친 이름' where audio_no=$1`, [no(1)]); await q('update segments set start_edit=2.6,end_edit=3.2 where segment_id=$1', [seg(1)]); const hash = (await fs.readFile(nasPath(`original/audio/${no(1)}.wav`))).length;
    await importList(path.join(dir, 'list.csv')); const r = await ingestFolder(dir, '시험'); expect(r.stored).toBe(0); expect(r.failed).toEqual([]); expect(await count()).toEqual(before);
    expect((await getClips([seg(1)]))[0]).toMatchObject({ title: '고친 이름', start: 2.6, end: 3.2 }); expect((await fs.readFile(nasPath(`original/audio/${no(1)}.wav`))).length).toBe(hash);
  });
  it('원본만 저장된 채 끊겼으면 라벨 사본과 변환 대기열을 채운다', async () => {
    const z = path.join(process.env.TEST_DIR!, 'p.zip'); execFileSync('python3', ['-I', '-c', 'import sys,zipfile,glob,os\nz=zipfile.ZipFile(sys.argv[1],"w")\nfor f in glob.glob(sys.argv[2]+"/*"): z.write(f,os.path.basename(f))\nz.writestr("manifest.csv","assetNo,sha256\\n")', z, dir]);
    await q(`delete from audio_files where kind='label' and audio_no=$1`, [no(1)]); await q(`delete from jobs where key like $1`, [`${no(1)}:%`]); await fs.rm(nasPath(`original/json/${no(1)}.json`));
    const src = await fileSource(z), r = await ingestPackage(src, { only: n => n === no(1) }); await src.close?.();
    expect(r).toMatchObject({ stored: 0, labeled: 1, failed: [] }); expect(JSON.parse(await fs.readFile(nasPath(`original/json/${no(1)}.json`), 'utf8')).audioNo).toBe(no(1)); expect(await one(`select 1 as ok from audio_files where kind='label' and audio_no=$1`, [no(1)])).toEqual({ ok: 1 }); expect((await q(`select state from jobs where kind='derive' and key like $1`, [`${no(1)}:%`])).map(j => j.state)).toEqual(['queued']);
    await runJobs(1);
  });
  it('해시가 다른 원본, WAV가 아닌 파일은 그것만 거부한다', async () => { const d = path.join(process.env.TEST_DIR!, 'bad'); await fs.mkdir(d, { recursive: true }); await fs.writeFile(path.join(d, `${no(1)}.wav`), wav(tone(1, () => 0))); await fs.writeFile(path.join(d, `${no(2)}.wav`), 'not a wav'); const r = await ingestFolder(d, '시험'); expect(r.failed.map(f => f.error).sort()).toEqual(['WAV 파일이 아닙니다', '원본 해시가 목록과 다릅니다']); });
  it('음원 길이를 넘는 구간은 검토 대기로 둔다', async () => { const d = path.join(process.env.TEST_DIR!, 'seg'); const s = { ...SPECS[0], n: 6, segs: [['chu', 5, 9]] as [keyof { chu: 1 }, number, number][] }; await fs.mkdir(d, { recursive: true }); const { label } = await import('../helpers/fixture.ts'); await fs.writeFile(path.join(d, `${no(6)}.json`), JSON.stringify(label(s))); await ingestFolder(d, '시험'); expect((await one('select state from segments where segment_id=$1', [seg(6)])).state).toBe('review'); expect(await getClips([seg(6)])).toEqual([]); });
  it('망가진 변환은 다섯 번 뒤 격리되고 다른 작업은 계속된다', async () => {
    await q(`insert into audio(audio_no,source,external_id,title_raw,right_id) select $1,'gugak-open',$1,'망가진 음원',right_id from audio where audio_no=$2`, [no(90), no(1)]); await q(`insert into audio_files values($1,'original','original/audio/none.wav',$2,1,'audio/wav')`, [no(90), 'f'.repeat(64)]); await q(`insert into jobs(kind,key) values('derive',$1)`, [`${no(90)}:x`]);
    for (let i = 0; i < 6; i++) { await runJobs(1); await q(`update jobs set next_at=now() where state='failed'`); } expect(await one('select state,attempts from jobs where key=$1', [`${no(90)}:x`])).toEqual({ state: 'quarantined', attempts: 5 }); expect((await one('select media_state from audio where audio_no=$1', [no(90)])).media_state).toBe('failed');
  });
  it('남은 용량 하한보다 적으면 멈춘다', async () => { process.env.NAS_MIN_FREE_GB = '99999999'; const d = await writeFixture(path.join(process.env.TEST_DIR!, 'space'), [{ ...SPECS[5], n: 91 }]); await importList(path.join(d, 'list.csv')); const r = await ingestFolder(d, '시험'); process.env.NAS_MIN_FREE_GB = '0'; expect(r.failed[0].error).toContain('용량'); });
});
describe('재생 파일', () => {
  it('부분 요청과 되묻기를 지킨다', async () => { const all = await get(1); expect(all.status).toBe(200); const body = Buffer.from(await all.arrayBuffer()), et = all.headers.get('etag')!; const r = await get(1, 'opus', { range: 'bytes=10-19' }); expect(r.status).toBe(206); expect(r.headers.get('content-range')).toBe(`bytes 10-19/${body.length}`); expect(Buffer.from(await r.arrayBuffer())).toEqual(body.subarray(10, 20)); expect((await get(1, 'opus', { range: 'bytes=99999999-' })).status).toBe(416); expect((await get(1, 'opus', { 'if-none-match': et })).status).toBe(304); });
  it('NAS가 끊기면 캐시에 있는 소리는 나고 없는 소리는 503이다', async () => { const old = env.nasRoot; process.env.NAS_ROOT = `${old}-gone`; expect((await get(1)).status).toBe(200); const r = await get(3); expect(r.status).toBe(503); expect(r.headers.get('retry-after')).toBeTruthy(); expect((await searchClips({})).total).toBeGreaterThan(0); process.env.NAS_ROOT = old; expect((await get(3)).status).toBe(200); });
  it('공개하지 않은 소리는 직접 주소로도 막고 관리자 미리 듣기만 허용한다', async () => { expect((await get(7)).status).toBe(404); await q(`update audio set publish_state='held' where audio_no=$1`, [no(5)]); expect((await get(5)).status).toBe(404); expect((await serve(new Request('http://x/'), no(5), 'opus', async () => true)).status).toBe(200); await q(`update audio set publish_state='published' where audio_no=$1`, [no(5)]); });
  it('회수하면 캐시가 있어도 바로 막힌다', async () => { const cached = async () => (await fs.readdir(env.cacheRoot)).length; expect((await get(4)).status).toBe(200); const n = await cached(); await q(`update audio set publish_state='withdrawn' where audio_no=$1`, [no(4)]); expect((await get(4)).status).toBe(404); await purge(no(4)); expect(await cached()).toBeLessThan(n); expect(await getClips([seg(4)])).toEqual([]); await importList(path.join(dir, 'list.csv')); expect((await get(4)).status).toBe(404); });
  it('운영자가 막은 이용조건을 재수집이 풀지 않는다', async () => { await q(`update rights r set allow_play=false,locked=true from audio a where a.right_id=r.id and a.audio_no=$1`, [no(3)]); await importList(path.join(dir, 'list.csv')); expect((await get(3)).status).toBe(404); await q(`update rights r set allow_play=true,locked=false from audio a where a.right_id=r.id and a.audio_no=$1`, [no(3)]); });
});
describe('글 발행', () => {
  const ok = { title: '제목', dek: '소개', photo: 'haegeum' };
  it('권리가 없는 소리가 들어가면 이유를 알려 주며 막는다', async () => { const p = await storyProblems({ ...ok, blocks: [{ type: 'text', text: '글' }, { type: 'segment', segmentId: seg(7) }, { type: 'playlist', playlist: 'none' }] }); expect(p).toHaveLength(2); expect(p[0]).toContain('2번째 소리'); expect(p[0]).toMatch(/재생용 파일|이용조건/); });
  it('모두 갖추면 통과한다', async () => expect(await storyProblems({ ...ok, blocks: [{ type: 'pair', a: seg(1), b: seg(2) }] })).toEqual([]));
  it('관리 화면은 공개할 수 없는 이유를 안다', async () => expect((await adminSound(no(7)))!.a.why).toBeTruthy());
});
describe('YouTube', () => {
  beforeAll(() => setSetting('youtubeWrite', { on: true }, '시험'));
  const PL = 'PLtestlist0001', ids = ['aaaaaaaaaaa', 'bbbbbbbbbbb', 'ccccccccccc', 'ddddddddddd'], yt = () => mock.state.yt, now = () => yt().items.map(i => i.v);
  beforeAll(async () => { await q(`insert into playlists(slug,youtube_id,title,state,managed,instrument_slugs) values('t',$1,'시험','published',true,'{haegeum}')`, [PL]); Object.assign(yt(), { items: ids.slice(0, 3).map((v, i) => ({ id: `I${i}`, v })), videos: Object.fromEntries(ids.filter(v => v !== 'bbbbbbbbbbb').map(v => [v, { privacy: 'public', embeddable: v !== 'ccccccccccc' }])) }); });
  it('공개 상태와 삽입 허용을 읽고 편집값을 지킨다', async () => { await refreshPlaylist('t'); await q(`update playlist_items set title_edit='고친 제목',featured=true where video_id='aaaaaaaaaaa'`); expect(await refreshPlaylist('t')).toMatchObject({ items: 3, unavailable: 1 }); const l = (await getPlaylist('t'))!; expect(l.items[0]).toMatchObject({ title: '고친 제목', featured: true, duration: 185 }); expect(l.items[1].availability).toBe('deleted'); expect(l.items[2].embeddable).toBe(false); });
  it('사라진 목록이면 마지막 정보를 두고 이유를 적는다', async () => { await q(`update playlists set youtube_id='PLgonegone01' where slug='t'`); await expect(refreshPlaylist('t')).rejects.toThrow('없거나 비공개'); await q(`update playlists set youtube_id=$1 where slug='t'`, [PL]); expect((await one(`select last_error from playlists where slug='t'`)).last_error).toContain('비공개'); expect((await getPlaylist('t'))!.items).toHaveLength(3); });
  const plan = async (w: string[]) => { const id = await planSync('t', w); await q(`update sync_runs set state='approved' where id=$1`, [id]); return id; };
  it('승인 전에는 아무것도 쓰지 않는다', async () => { const id = await planSync('t', [ids[3], ids[0]]); expect(yt().writes).toBe(0); await expect(runSync(id)).rejects.toThrow('승인'); expect(now()).toEqual(ids.slice(0, 3)); });
  it('사용량이 떨어지면 멈추고 다음 날 그 자리부터 잇는다', async () => { const id = await plan([ids[2], ids[3], ids[0]]); yt().failAfter = 1; expect(await runSync(id)).toMatchObject({ state: 'paused', done: 1 }); await expect(runSync(id)).rejects.toThrow('시각'); yt().failAfter = -1; await q('update sync_runs set resume_at=now() where id=$1', [id]); expect(await runSync(id)).toMatchObject({ state: 'done' }); expect(now()).toEqual([ids[2], ids[3], ids[0]]); });
  it('답을 못 받은 쓰기를 두 번 하지 않는다', async () => { const id = await plan([ids[1], ids[2], ids[3], ids[0]]); yt().dropReply = true; expect((await runSync(id)).state).toBe('paused'); await q('update sync_runs set resume_at=now() where id=$1', [id]); expect((await runSync(id)).state).toBe('done'); expect(now()).toEqual([ids[1], ids[2], ids[3], ids[0]]); });
  it('그사이 목록이 바뀌었으면 덮어쓰지 않는다', async () => { const id = await plan([ids[0]]); yt().items.reverse(); const w = yt().writes; expect((await runSync(id)).state).toBe('conflict'); expect(yt().writes).toBe(w); });
  it('다른 채널의 목록은 바꾸지 않는다', async () => { yt().channel = 'UCother'; await expect(planSync('t', [ids[0]])).rejects.toThrow('채널'); yt().channel = 'UCmine'; });
  it('30일이 지난 외부 정보는 지우고 링크만 남긴다', async () => { await q(`update playlist_items set checked_at=now()-interval '31 days' where playlist_slug='t'`); await q(`update playlists set checked_at=now()-interval '31 days' where slug='t'`); await expireStale(); expect((await one(`select title,title_edit from playlist_items where playlist_slug='t' and video_id='aaaaaaaaaaa'`))).toEqual({ title: '', title_edit: '고친 제목' }); const l = (await getPlaylist('t'))!; expect(l.items).toEqual([]); expect(l.youtubeId).toBe(PL); });
});
describe('국립국악원 음원 API', () => {
  const row = (i: number, d = '2026-12-01') => ({ audioNo: `AUD-9998-${String(i).padStart(6, '0')}`, title: `곡 ${i}`, license: 'KOGL1', instCode: 'gk:inst.haegeum', updatedAt: d });
  it('끊겨도 그 묶음부터 잇고, 다음에는 바뀐 것만 받는다', async () => {
    mock.state.gugak.rows = Array.from({ length: 250 }, (_, i) => row(i)); mock.state.gugak.failures = 2; expect(await syncApi()).toMatchObject({ updated: 250, rejected: 0, total: 250 }); expect((await one(`select count(*) n from audio where audio_no like 'AUD-9998%'`)).n).toBe(250);
    await q(`update ingest_state set cursor=$1 where source='gugak-api'`, [JSON.stringify({ cursor: '200', started: '2027-01-01T00:00:00Z' })]); expect((await syncApi()).updated).toBe(50);
    mock.state.gugak.rows[3] = { ...row(3, '2099-01-01'), title: '바뀐 곡' }; expect((await syncApi()).updated).toBe(1); expect((await one(`select title_raw from audio where audio_no='AUD-9998-000003'`)).title_raw).toBe('바뀐 곡'); });
  it('키가 거부되면 키를 드러내지 않고 멈춘다', async () => { process.env.GUGAK_API_KEY = 'wrong-secret'; const e = await syncApi().catch(x => x as Error) as Error; expect(e.message).toContain('30'); expect(e.message).not.toContain('wrong-secret'); });
});
