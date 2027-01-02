import Link from 'next/link';
import { Act, Form } from '@/components/admin/Act.tsx';
import { when } from '@/components/admin/Tasks.tsx';
import { EXAMPLE, LIMITS, PROMPT } from '@/lib/ai.ts';
import { requireAdmin } from '@/lib/auth.ts';
import { getInstruments } from '@/lib/data.ts';
import { one, q } from '@/lib/db.ts';
import { GENRES } from '@/config/genres.ts';
import { newBatch, readBatch, undoBatch, useBatch as applyReply } from '../actions.ts';
const ST: Record<string, string> = { open: '응답을 기다림', checked: '확인함, 적용 전', applied: '적용함', reverted: '되돌림', failed: '실패, 기본 규칙 사용' };
/** 운영자가 적은 메모만 밖으로 나간다. 영상 제목이나 이용자 정보는 담지 않는다. */
export default async function Page() {
  await requireAdmin(); const [wait, rows, insts] = await Promise.all([one(`select count(*) n from videos where state='candidate' and tagged_by='rule' and coalesce(trim(editor_note),'')<>''`), q(`select *,expires_at<now() old from ai_batches order by created_at desc limit 10`), getInstruments()]), items = await q(`select i.*,coalesce(v.title_edit,v.title) title from ai_items i join videos v using(video_id) where batch_id=any($1) order by cand_id`, [rows.map(r => r.id)]), nm = (x: string) => insts.find(i => i.slug === x)?.name ?? GENRES.find(g => g.slug === x)?.name ?? x;
  return <><h1>AI 분류</h1><p className="adm-sub">후보 영상에 직접 적은 편집 메모만 내보내고, 돌아온 JSON을 검사해 분류와 추천 문구에만 씁니다. 적용해도 공개되지는 않습니다.</p>
    <div className="adm-two"><section><h2>내보내기</h2><p>메모가 있는 후보가 {wait!.n}편 있습니다. {wait!.n === 0 && <Link href="/admin/videos">후보에 메모 적기</Link>}</p><Form action={newBatch} submit="묶음 만들기"><label>한 번에 담을 수<input name="size" type="number" min={1} max={50} defaultValue={20} /></label></Form></section>
      <section><h2>AI에 함께 넣을 말</h2><p className="adm-copy">{PROMPT}</p><details><summary>응답 예시</summary><pre>{JSON.stringify(EXAMPLE, null, 2)}</pre></details></section></div>
    <section><h2>묶음</h2>{!rows.length && <p>아직 없습니다.</p>}<ul className="vid">{rows.map(b => { const its = items.filter(i => i.batch_id === b.id), good = its.filter(i => i.state === 'valid'); return <li key={b.id} className="ai-row"><div><b className="num">{b.id}</b><p className="vid-by">{when(b.created_at)}, {b.mode === 'auto' ? '자동 요청' : '파일'}, {its.length}편<br />{b.old && b.state !== 'applied' ? '기한이 지남' : ST[b.state]}{b.error && `. ${b.error}`}</p></div><div>
      {['open', 'checked'].includes(b.state) && !b.old && <><p><a className="btn btn-dark" href={`/api/admin/ai/${b.id}`} download>요청 JSON 내려받기</a></p><Form action={readBatch.bind(null, b.id)} submit="응답 확인"><label>응답 붙여 넣기<textarea name="json" rows={4} placeholder='{"version":1, ...}' /></label><label>또는 파일, {LIMITS.bytes / 1000}KB까지<input name="file" type="file" accept=".json,application/json" /></label></Form></>}
      {b.state === 'checked' && !b.old && <Form action={applyReply.bind(null, b.id)} submit={`고른 줄 적용`}>{its.map(i => <div key={i.cand_id} className="ai-item" data-bad={i.state === 'invalid' ? '' : undefined}>{i.state === 'valid' ? <label className="chk"><input type="checkbox" name="ids" value={i.cand_id} defaultChecked />{i.title}</label> : <p>{i.title}</p>}<span>{i.state === 'valid' ? i.value.review ? '사람이 확인해야 한다고 표시함' : `${[...i.value.instruments, ...i.value.genres].map(nm).join(', ')}. ${i.value.reason || '문구 없음'}` : i.errors.join('. ')}</span></div>)}{!good.length && <p>적용할 수 있는 줄이 없습니다. 응답을 고쳐 다시 넣어 주세요.</p>}</Form>}
      {b.state === 'applied' && <Act run={undoBatch.bind(null, b.id)} confirm="이 묶음이 바꾼 분류를 되돌릴까요?">되돌리기</Act>}</div></li>; })}</ul></section>
    <section><h2>영상 제작용 주제</h2><p className="adm-sub">글, 소리 비교, 편성에서 만든 주제와 출처, 이용조건을 JSON으로 내려받습니다. 쇼츠를 만드는 기능은 아직 없습니다.</p><p><a className="btn btn-line" href="/api/admin/topics" download>주제 JSON 내려받기</a></p></section></>;
}
