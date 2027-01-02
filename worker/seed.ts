import fs from 'node:fs/promises';
import { q, tx } from '../lib/db.ts';
import { instrumentOf, TECHNIQUES } from '../lib/catalog.ts';
import { EDITIONS, proposeAll } from '../lib/editions.ts';
import { isFree, normKey } from '../lib/shows.ts';
import { INSTRUMENTS } from '../config/instruments.ts';

/** 처음 한 번 넣는 편집 자료. 다시 실행해도 운영자가 고친 글과 목록은 덮어쓰지 않는다. */
export async function seed() {
  const added: string[] = [];
  for (const [i, x] of INSTRUMENTS.entries()) if ((await q(`insert into instruments(slug,name,gk_codes,aliases,family,tagline,intro,photo,sort,class) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) on conflict(slug) do update set name=$2,aliases=$4,family=$5,tagline=$6,intro=$7,photo=$8,sort=$9,class=$10 returning (xmax=0) as added`,
    [x.slug, x.name, [], x.aliases, x.family, x.tagline, x.intro, x.photo, i, x.cls]))[0].added) added.push(x.slug);
  // 새로 생긴 악기만 이미 모은 목록에 잇는다. 운영자가 일부러 비워 둔 값은 건드리지 않는다.
  let linked = 0;
  if (added.length) for (const r of await q(`select distinct inst_code from audio where instrument_slug is null and inst_code is not null`)) { const s = instrumentOf(r.inst_code); if (s && added.includes(s)) linked += (await q('update audio set instrument_slug=$1 where instrument_slug is null and inst_code=$2 returning audio_no', [s, r.inst_code])).length; }
  for (const [i, t] of TECHNIQUES.entries()) await q(`insert into techniques values($1,$2,$3,$4,$5,$6,$7) on conflict(slug) do update set gk_code=$2,name=$3,short=$4,listen_for=$5,aliases=$6,sort=$7`, [t.slug, t.gk, t.name, t.short, t.listen, t.aliases, i]);
  const content = JSON.parse(await fs.readFile('config/seed-content.json', 'utf8').catch(() => '{"playlists":[],"stories":[]}')); let n = 0;
  for (const [i, p] of content.playlists.entries()) await tx(async c => {
    const r = await c.query(`insert into playlists(slug,youtube_id,title,blurb,source_title,channel_title,channel_url,instrument_slugs,genres,moods,state,sort,verify_method,checked_at,item_count,genre_slugs) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16) on conflict do nothing returning slug`,
      [p.slug, p.youtubeId, p.title, p.blurb, p.sourceTitle, p.channelTitle, p.channelUrl, p.instruments, p.genres, p.moods, p.state, i, p.verifyMethod, p.checkedAt, p.itemCount, p.genreSlugs ?? []]);
    if (!r.rowCount) return; n++;
    for (const v of p.items) await c.query(`insert into playlist_items(playlist_slug,position,video_id,title,channel_title,duration_sec,availability,featured,note,checked_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`, [p.slug, v.position, v.videoId, v.title, v.channel, v.duration, 'ok', !!v.featured, v.note ?? null, p.checkedAt]);
  });
  // 편집 자료는 사람이 읽을 수 있게 음원 번호와 시작 시각으로 적고, 넣을 때 구간 번호로 바꾼다.
  const id = async ([no, at]: [string, number]) => (await q('select segment_id from segments where audio_no=$1 and abs(start_sec-$2)<0.001', [no, at]))[0]?.segment_id as string | undefined;
  for (const [i, p] of (content.pairs ?? []).entries()) {
    const a = await id(p.a), b = await id(p.b); if (!a || !b) continue; // 아직 반입하지 않은 음원
    n += (await q(`insert into pairs(title,note,instrument_slug,segment_a,segment_b,state,sort) values($1,$2,$3,$4,$5,'published',$6) on conflict do nothing returning id`, [p.title, p.note, p.instrument, a, b, i])).length;
  }
  for (const [i, s] of content.stories.entries()) {
    const blocks = await Promise.all(s.blocks.map(async (b: { at?: [string, number]; atA?: [string, number]; atB?: [string, number] }) => { const { at, atA, atB, ...x } = b; return at ? { ...x, segmentId: await id(at) } : atA && atB ? { ...x, a: await id(atA), b: await id(atB) } : x; }));
    if (blocks.some(b => ('type' in b) && ((b.type === 'segment' && !b.segmentId) || (b.type === 'pair' && (!b.a || !b.b))))) continue; // 쓰인 음원을 아직 반입하지 않음
    const whole = blocks.flatMap(b => 'type' in b && b.type === 'track' ? [(b as unknown as { audioNo: string }).audioNo] : []); if (whole.length && (await q('select 1 from playable where audio_no=any($1)', [whole])).length < new Set(whole).size) continue;
    await tx(async c => {
    const r = await c.query(`insert into stories(slug,title,dek,photo,instrument_slugs,state,version,published_version,sort,published_at) values($1,$2,$3,$4,$5,$6,1,case when $6='published' then 1 end,$7,case when $6='published' then now() end) on conflict do nothing returning slug`, [s.slug, s.title, s.dek, s.photo, s.instruments, s.state, s.sort ?? i]);
    if (r.rowCount) { n++; await c.query(`insert into story_versions(slug,version,title,dek,blocks,author,photo,instrument_slugs) values($1,1,$2,$3,$4,'초기 편집본',$5,$6)`, [s.slug, s.title, s.dek, JSON.stringify(blocks), s.photo, s.instruments]); }
    });
  }
  n += await seedPortal();
  return { instruments: INSTRUMENTS.length, linked, techniques: TECHNIQUES.length, newContent: n };
}
/** 확인한 영상, 공식 채널, 공연 일정. 이미 있으면 운영자가 고친 값을 그대로 둔다. */
async function seedPortal() {
  const d = JSON.parse(await fs.readFile('config/seed-portal.json', 'utf8').catch(() => '{"channels":[],"videos":[],"performances":[],"playlistGenres":{}}')); let n = 0;
  for (const c of d.channels) n += (await q(`insert into channels(channel_id,title,url,note,role,instrument_slugs) values($1,$2,$3,$4,$5,$6) on conflict do nothing returning 1`, [c.id, c.title, c.url, c.note, c.role ?? 'watch', c.instruments ?? []])).length;
  for (const v of d.videos) n += (await q(`insert into videos(video_id,title,title_edit,channel_id,channel_title,published_at,embeddable,availability,instrument_slugs,genre_slugs,moods,form,kind,note,pick,state,source,checked_at,decided_at,decided_by,tagged_by,first_checked) values($1,$2,$3,$4,$5,$6,true,'ok',$7,$8,$9,$10,$11,$12,$13,'published',$14,$15,$15,'초기 편집본','editor',true) on conflict do nothing returning 1`,
    [v.id, v.title, v.edit ?? null, v.channelId, v.channel, v.published, v.instruments, v.genres, v.moods, v.form, v.kind, v.note ?? null, !!v.pick, d.videoSource, d.checkedAt])).length;
  for (const p of d.performances) n += (await q(`insert into performances(source,external_id,title,starts_at,venue,region,host,price,url,note,instrument_slugs,genre_slugs,state,checked_at) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,'published',$13) on conflict do nothing returning 1`,
    [d.performanceSource, p.id, p.title, p.at, p.venue, '서울', p.host, p.price ?? null, `https://www.gugak.go.kr/site/program/performance/detail?menuid=001001001&performance_id=${p.id}`, p.note ?? null, p.instruments ?? [], p.genres ?? [], d.checkedAt])).length;
  for (const [i, [slug, title, category, blurb, rule]] of EDITIONS.entries()) n += (await q(`insert into editions(slug,title,blurb,category,rule,sort) values($1,$2,$3,$4,$5,$6) on conflict do nothing returning 1`, [slug, title, blurb, category, JSON.stringify(rule), i])).length;
  // 앞 판에서 넘어온 공연에도 이름 열쇠와 무료 여부를 채운다. 비어 있는 것만 채운다.
  for (const p of await q('select id,title,venue,starts_at,price,free from performances where norm_key is null')) await q('update performances set norm_key=$2,free=coalesce(free,$3) where id=$1', [p.id, normKey(p.title, p.venue, p.starts_at), isFree(p.price)]);
  if (!(await q(`select 1 from editions where state<>'draft' or version>1 limit 1`)).length) await proposeAll();
  for (const [slug, g] of Object.entries(d.playlistGenres)) await q(`update playlists set genre_slugs=$2 where slug=$1 and genre_slugs='{}'`, [slug, g]);
  return n;
}
