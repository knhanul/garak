import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Act, Form } from '@/components/admin/Act.tsx';
import { SegmentEdit } from '@/components/admin/SegmentEdit.tsx';
import { PlayClip } from '@/components/PlayClip.tsx';
import { adminSound } from '@/lib/admin.ts';
import { requireAdmin } from '@/lib/auth.ts';
import { getInstruments } from '@/lib/data.ts';
import type { Clip } from '@/lib/types.ts';
import { retryJob, saveAudio, saveRights, setPublish } from '../../actions.ts';
export default async function Page({ params }: { params: Promise<{ no: string }> }) {
  await requireAdmin(); const no = (await params).no, d = await adminSound(no); if (!d) notFound(); const insts = await getInstruments(), { a } = d, pub = a.publish_state === 'published';
  const whole: Clip = { id: no, audioNo: no, v: a.media_version, title: a.title_edit ?? a.piece, instrument: a.instrument_slug ?? '', instrumentName: a.instrument_name ?? '', technique: null, techniqueName: '전체', start: 0, end: a.duration ?? 0, duration: a.duration ?? 0, jangdan: null };
  return <><h1>{a.title_edit ?? a.piece}</h1><p className="adm-sub">{a.title_raw}, {no}</p>
    <section className="adm-sum" data-ok={pub}><p>{pub ? '공개 중입니다.' : a.publish_state === 'withdrawn' ? `회수했습니다. ${a.withdraw_reason}` : a.why ? `공개할 수 없습니다. ${a.why}.` : '공개할 수 있습니다.'}</p>{a.media_state === 'ready' && <PlayClip clip={whole} mode="full" className="btn btn-dark">전체 듣기</PlayClip>}{pub && <Link className="btn btn-line" href={`/sounds/${no}`}>공개 화면</Link>}</section>
    <div className="adm-two"><section><h2>공개</h2>{pub ? <Form action={setPublish.bind(null, no)} submit="회수하기" danger><input type="hidden" name="to" value="withdrawn" /><label>회수하는 이유<input name="reason" required /></label>{d.uses.length > 0 && <p>이 소리를 쓴 글: {d.uses.map(u => u.title).join(', ')}</p>}</Form> : <Form action={setPublish.bind(null, no)} submit="공개하기"><input type="hidden" name="to" value="published" /></Form>}
        <h2>이름과 설명</h2><Form action={saveAudio.bind(null, no)} submit="저장"><label>보여 줄 제목<input name="title" defaultValue={a.title_edit ?? ''} placeholder={a.piece} /></label><label>설명<textarea name="caption" rows={3} defaultValue={a.caption_edit ?? ''} placeholder={a.caption_raw ?? ''} /></label><label>악기<select name="instrument" defaultValue={a.instrument_slug ?? ''}><option value="">정하지 않음</option>{insts.map(i => <option key={i.slug} value={i.slug}>{i.name}</option>)}</select></label></Form></section>
      <section><h2>이용조건</h2><Form action={saveRights.bind(null, no)} submit="이용조건 기록"><label>조건<select name="license" defaultValue={a.license_code ?? ''}><option value="">모름</option><option value="KOGL1">공공누리 제1유형</option><option value="KOGL2">공공누리 제2유형</option><option value="OWN">개별 이용허락</option></select></label><label>근거 주소<input name="evidence" type="url" defaultValue={a.evidence_url ?? ''} /></label><label>확인한 내용<textarea name="note" rows={2} defaultValue={a.evidence_note ?? ''} /></label><label className="chk"><input type="checkbox" name="play" defaultChecked={a.allow_play} />재생 허용</label><label className="chk"><input type="checkbox" name="process" defaultChecked={a.allow_process} />재생용 변환 허용</label></Form><p className="hint">{a.provider}. {a.checked_at ? `${new Date(a.checked_at).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })} ${a.checked_by} 확인${a.locked ? ', 재수집해도 바뀌지 않음' : ''}` : '아직 확인하지 않음'}</p>
        <h2>파일</h2><ul className="adm-rows">{d.files.map(f => <li key={f.kind}><div><b>{{ original: '원본', opus: 'Opus', aac: 'AAC', analysis: '파형과 음높이', label: '라벨' }[f.kind as string]}</b><span className="num">{(f.size / 1024).toFixed(0)}KB{f.offset_ms !== null ? `, 원본과 시각 차이 ${f.offset_ms}ms` : ''}</span></div></li>)}{d.jobs.filter(j => j.state !== 'done').map(j => <li key={j.id}><div><b>변환 {j.state}</b><span>{j.error}</span></div><Act run={retryJob.bind(null, j.id)}>다시 시도</Act></li>)}</ul></section></div>
    <section><h2>구간 {d.segments.length}개</h2>{a.media_state === 'ready' ? <ul className="segs-edit">{d.segments.map(s => <SegmentEdit key={s.clip.id} {...s} />)}</ul> : <p>재생용 파일이 준비되면 들으며 조정할 수 있습니다.</p>}</section></>;
}
