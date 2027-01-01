import { Choices } from '@/components/admin/Act.tsx';
import { GENRES } from '@/config/genres.ts';
import { requireAdmin } from '@/lib/auth.ts';
import { getInstruments } from '@/lib/data.ts';
import { q } from '@/lib/db.ts';
import { saveShow } from '../actions.ts';
const local = (d: Date) => new Date(d.getTime() + 9 * 3_600_000).toISOString().slice(0, 16), when = (d: Date) => d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' });
type Row = Record<string, never> & { id: number; title: string; starts_at: Date; venue: string; region: string; host: string; price: string | null; url: string; note: string | null; instrument_slugs: string[]; genre_slugs: string[]; state: string; checked_at: Date };
/** 공연은 공식 안내를 눈으로 확인하고 적는다. 지난 공연은 공개 화면에서 저절로 빠진다. */
export default async function Page() {
  await requireAdmin(); const [rows, insts] = await Promise.all([q<Row>(`select * from performances where starts_at>now()-interval '7 days' order by starts_at,id limit 200`), getInstruments()]);
  const fields = (r?: Row) => <><div className="adm-grid"><label className="wide">제목<input name="title" required defaultValue={r?.title} maxLength={160} /></label><label>날짜와 시각<input name="at" type="datetime-local" required defaultValue={r && local(r.starts_at)} /></label><label>장소<input name="venue" required defaultValue={r?.venue} /></label><label>지역<input name="region" required defaultValue={r?.region ?? '서울'} /></label><label>주최<input name="host" required defaultValue={r?.host} /></label><label>관람료<input name="price" defaultValue={r?.price ?? ''} placeholder="확인한 것만" /></label><label className="wide">공식 안내 주소<input name="url" type="url" required defaultValue={r?.url} placeholder="https://" /></label><label className="wide">한 줄 소개<input name="note" defaultValue={r?.note ?? ''} maxLength={300} /></label></div>
    <fieldset><legend>갈래</legend>{GENRES.map(x => <label key={x.slug} className="chk"><input type="checkbox" name="genres" value={x.slug} defaultChecked={r?.genre_slugs.includes(x.slug)} />{x.name}</label>)}</fieldset><fieldset><legend>악기</legend>{insts.map(x => <label key={x.slug} className="chk"><input type="checkbox" name="instruments" value={x.slug} defaultChecked={r?.instrument_slugs.includes(x.slug)} />{x.name}</label>)}</fieldset></>;
  return <><h1>공연</h1><p className="adm-sub">공식 안내를 열어 날짜와 장소를 확인한 공연만 올려 주세요. 저장하면 확인한 시각이 함께 남습니다.</p>
    <details className="adm-new"><summary>공연 넣기</summary><Choices action={saveShow.bind(null, null)} buttons={[['published', '확인했고 공개', 'btn-main'], ['draft', '초안으로 저장']]}>{fields()}</Choices></details>
    <ul className="adm-rows shows-adm">{rows.map(r => <li key={r.id}><details><summary><span><b>{r.title}</b><span>{when(r.starts_at)}, {r.venue}. {{ draft: '초안', published: '공개', withdrawn: '내림' }[r.state]}. {when(r.checked_at)} 확인</span></span></summary><Choices action={saveShow.bind(null, r.id)} buttons={[['published', '다시 확인하고 공개', 'btn-main'], ['draft', '초안으로'], ['withdrawn', '내리기']]}>{fields(r)}</Choices></details></li>)}</ul></>;
}
