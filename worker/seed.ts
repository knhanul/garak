import fs from 'node:fs/promises';
import { q, tx } from '../lib/db.ts';
import { TECHNIQUES } from '../lib/catalog.ts';
import { INSTRUMENTS } from '../config/instruments.ts';

/** 처음 한 번 넣는 편집 자료. 다시 실행해도 운영자가 고친 글과 목록은 덮어쓰지 않는다. */
export async function seed() {
  for (const [i, x] of INSTRUMENTS.entries()) await q(`insert into instruments values($1,$2,$3,$4,$5,$6,$7,$8,$9) on conflict(slug) do update set name=$2,aliases=$4,family=$5,tagline=$6,intro=$7,photo=$8,sort=$9`,
    [x.slug, x.name, [], x.aliases, x.family, x.tagline, x.intro, x.photo, i]);
  for (const [i, t] of TECHNIQUES.entries()) await q(`insert into techniques values($1,$2,$3,$4,$5,$6,$7) on conflict(slug) do update set gk_code=$2,name=$3,short=$4,listen_for=$5,aliases=$6,sort=$7`, [t.slug, t.gk, t.name, t.short, t.listen, t.aliases, i]);
  const content = JSON.parse(await fs.readFile('config/seed-content.json', 'utf8').catch(() => '{"playlists":[],"stories":[]}')); let n = 0;
  for (const [i, p] of content.playlists.entries()) await tx(async c => {
    const r = await c.query(`insert into playlists(slug,youtube_id,title,blurb,source_title,channel_title,channel_url,instrument_slugs,genres,moods,state,sort,verify_method,checked_at,item_count) values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15) on conflict do nothing returning slug`,
      [p.slug, p.youtubeId, p.title, p.blurb, p.sourceTitle, p.channelTitle, p.channelUrl, p.instruments, p.genres, p.moods, p.state, i, p.verifyMethod, p.checkedAt, p.itemCount]);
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
    await tx(async c => {
    const r = await c.query(`insert into stories(slug,title,dek,photo,instrument_slugs,state,version,published_version,sort,published_at) values($1,$2,$3,$4,$5,$6,1,case when $6='published' then 1 end,$7,case when $6='published' then now() end) on conflict do nothing returning slug`, [s.slug, s.title, s.dek, s.photo, s.instruments, s.state, i]);
    if (r.rowCount) { n++; await c.query(`insert into story_versions(slug,version,title,dek,blocks,author,photo,instrument_slugs) values($1,1,$2,$3,$4,'초기 편집본',$5,$6)`, [s.slug, s.title, s.dek, JSON.stringify(blocks), s.photo, s.instruments]); }
    });
  }
  return { instruments: INSTRUMENTS.length, techniques: TECHNIQUES.length, newContent: n };
}
