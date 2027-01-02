import { q, one } from './db.ts';
import { photo } from '@/components/Photo.tsx';
import type { Block, Clip } from './types.ts';
/** 공개 여부와 관계없이 관리자가 검토할 음원을 읽는다. 호출하기 전에 반드시 권한을 확인한다. */
export const WHY_AUDIO = `case when a.media_state<>'ready' then '재생용 파일이 아직 없음' when r.checked_at is null then '이용조건을 확인하지 않음' when not r.allow_play then '재생이 허용되지 않은 이용조건' when a.instrument_slug is null then '악기를 정하지 않음' end`;
/** 영상과 공연에서 손봐야 할 것만 추린다. */
export const portalHealth = () => one(`select (select count(*) from videos where state='candidate') candidates,(select count(*) from videos where state='published') videos,(select count(*) from videos where state='published' and (availability<>'ok' or checked_at<now()-interval '30 days')) gone,(select count(*) from videos where state='published' and availability='ok' and checked_at between now()-interval '30 days' and now()-interval '24 days') aging,(select count(*) from performances where state='published' and starts_at>now()) shows,(select coalesce(json_agg(json_build_object('title',title,'error',last_error)),'[]') from channels where enabled and last_error is not null) channels`);
export async function dashboard() {
  const [audio, jobs, states, lists, api, failing, log] = await Promise.all([
    one(`select count(*) total,count(*) filter(where media_state='ready') ready,count(*) filter(where publish_state='published') published,count(*) filter(where publish_state='withdrawn') withdrawn,count(*) filter(where media_state='failed') failed from audio`),
    q(`select state,count(*) n from jobs group by 1`), one(`select count(*) filter(where state='review') review,count(*) total from segments`),
    q(`select slug,title,last_error,checked_at,checked_at<now()-interval '25 days' as old from playlists where state<>'withdrawn' and (last_error is not null or checked_at is null or checked_at<now()-interval '25 days')`),
    q(`select source,last_total,updated_at from ingest_state order by 1`), q(`select id,kind,key,state,attempts,error,next_at from jobs where state in('failed','quarantined') order by updated_at desc limit 30`), q(`select actor,action,target,detail,at from audit_log order by id desc limit 12`)]);
  return { audio, jobs: Object.fromEntries(jobs.map(j => [j.state, j.n])) as Record<string, number>, segments: states, lists, api, failing, log };
}
export async function adminAudio(f: { q?: string; state?: string; instrument?: string; page?: number }) {
  const w = ['true'], v: unknown[] = []; if (f.q) { v.push(`%${f.q.toLowerCase().replace(/[%_\\]/g, m => '\\' + m)}%`); w.push(`(a.search like $${v.length} or lower(a.audio_no) like $${v.length} or lower(a.title_edit) like $${v.length})`); }
  if (f.instrument) { v.push(f.instrument); w.push(`a.instrument_slug=$${v.length}`); }
  w.push({ ready: `a.publish_state='held' and ${WHY_AUDIO} is null`, blocked: `a.publish_state='held' and a.media_state='ready' and ${WHY_AUDIO} is not null`, published: `a.publish_state='published'`, withdrawn: `a.publish_state='withdrawn'`, failed: `a.media_state='failed'`, review: `exists(select 1 from segments s where s.audio_no=a.audio_no and s.state='review')` }[f.state ?? ''] ?? 'true');
  const from = `from audio a left join rights r on r.id=a.right_id left join instruments i on i.slug=a.instrument_slug where ${w.join(' and ')}`, size = 40;
  return { total: (await one(`select count(*) n ${from}`, v)).n as number, size, rows: await q(`select a.audio_no,coalesce(a.title_edit,a.piece) title,a.title_raw,i.name instrument,a.media_state,a.publish_state,r.license_code,${WHY_AUDIO} why ${from} order by (a.media_state='ready') desc,a.audio_no limit ${size} offset ${((f.page ?? 1) - 1) * size}`, v) };
}
export async function adminSound(no: string) {
  const a = await one(`select a.*,i.name instrument_name,r.license_code,r.license_name,r.evidence_url,r.evidence_note,r.checked_at,r.checked_by,r.allow_play,r.allow_process,r.locked,r.source_url,r.provider,${WHY_AUDIO} why from audio a left join rights r on r.id=a.right_id left join instruments i on i.slug=a.instrument_slug where a.audio_no=$1`, [no]); if (!a) return null;
  const [segments, files, jobs, uses] = await Promise.all([q(`select s.*,coalesce(t.name,s.code_name,'구간') name,t.slug technique from segments s left join techniques t on t.gk_code=s.gk_code where audio_no=$1 order by start_sec`, [no]), q('select kind,path,size,offset_ms from audio_files where audio_no=$1 order by 1', [no]), q(`select id,state,attempts,error from jobs where kind='derive' and key like $1||':%' order by id desc`, [no]),
    q(`select distinct s.slug,v.title from stories s join story_versions v on v.slug=s.slug and v.version=s.published_version, segments g where s.state='published' and g.audio_no=$1 and v.blocks::text like '%'||g.segment_id||'%'`, [no])]);
  const clip = (s: { segment_id: string; name: string; technique: string | null; start_edit: number | null; start_sec: number; end_edit: number | null; end_sec: number }): Clip => ({ id: s.segment_id, audioNo: no, v: a.media_version, title: a.title_edit ?? a.piece, instrument: a.instrument_slug ?? '', instrumentName: a.instrument_name ?? '', technique: s.technique, techniqueName: s.name, start: s.start_edit ?? s.start_sec, end: s.end_edit ?? s.end_sec, duration: a.duration ?? 0, jangdan: a.jangdan_name });
  return { a, files, jobs, uses, segments: segments.map(s => ({ clip: clip(s), raw: [s.start_sec, s.end_sec] as [number, number], edited: s.start_edit !== null || s.end_edit !== null, state: s.state as string, reason: s.state_reason as string | null, note: s.note_edit as string | null })) };
}
/** 글을 발행해도 되는지 살핀다. 하나라도 걸리면 이유를 모두 돌려준다. */
export async function storyProblems(s: { title: string; dek: string; photo: string | null; blocks: Block[] }): Promise<string[]> {
  const out: string[] = []; if (!s.title.trim()) out.push('제목이 비었습니다'); if (!s.dek.trim()) out.push('한 줄 소개가 비었습니다'); if (!s.photo || !photo(s.photo).credit.license.includes('공공누리')) out.push('출처를 확인한 대표 사진을 골라 주세요'); if (!s.blocks.length) out.push('본문이 비었습니다');
  const playable = async (id: string) => one(`select p.audio_no,(select coalesce(x.title_edit,x.piece) from audio x where x.audio_no=s.audio_no) title,s.state,(select ${WHY_AUDIO} from audio a left join rights r on r.id=a.right_id where a.audio_no=s.audio_no) why from segments s left join playable p using(audio_no) where s.segment_id=$1`, [id]);
  for (const [i, b] of s.blocks.entries()) {
    const at = `${i + 1}번째 ` + { text: '문단', heading: '소제목', quote: '인용', segment: '소리', track: '곡', pair: '비교', playlist: '재생목록', video: '영상', story: '다음 글', instrument: '악기', source: '출처' }[b.type];
    if ('text' in b && b.type !== 'instrument' && !b.text?.trim()) out.push(`${at}이 비었습니다`);
    for (const id of b.type === 'segment' ? [b.segmentId] : b.type === 'pair' ? [b.a, b.b] : []) { const r = id ? await playable(id) : null; if (!r) out.push(`${at}에 쓸 소리를 골라 주세요`); else if (!r.audio_no) out.push(`${at}의 ‘${r.title}’은 공개할 수 없는 소리입니다. ${r.why ?? '아직 공개하지 않음'}`); else if (r.state !== 'ok') out.push(`${at}의 ‘${r.title}’ 구간은 검토가 끝나지 않았습니다`); }
    if (b.type === 'track') { const r = b.audioNo ? await one(`select p.audio_no,coalesce(a.title_edit,a.piece) title,${WHY_AUDIO} why from audio a left join rights r on r.id=a.right_id left join playable p using(audio_no) where a.audio_no=$1`, [b.audioNo]) : null; if (!r) out.push(`${at}을 골라 주세요`); else if (!r.audio_no) out.push(`${at} ‘${r.title}’은 공개할 수 없는 소리입니다. ${r.why ?? '아직 공개하지 않음'}`); }
    if (b.type === 'video' && b.playlist === 'v') { if (!(await one(`select 1 from videos where video_id=$1 and state='published' and availability='ok'`, [b.videoId]))) out.push(`${at}을 지금은 볼 수 없습니다`); }
    else if (b.type === 'playlist' || b.type === 'video') { const l = await one(`select state from playlists where slug=$1`, [b.playlist]); if (l?.state !== 'published') out.push(`${at}이 공개 상태가 아닙니다`); else if (b.type === 'video' && !(await one(`select 1 from playlist_items where playlist_slug=$1 and video_id=$2 and availability='ok'`, [b.playlist, b.videoId]))) out.push(`${at}을 지금은 볼 수 없습니다`); }
    if (b.type === 'story' && !(await one(`select 1 from stories where slug=$1 and state='published'`, [b.slug]))) out.push(`${at}이 발행되지 않았습니다`);
  }
  return out;
}
