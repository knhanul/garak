import Link from 'next/link';
import { Act, Form } from '@/components/admin/Act.tsx';
import { Tasks, told, when } from '@/components/admin/Tasks.tsx';
import { requireAdmin } from '@/lib/auth.ts';
import { q } from '@/lib/db.ts';
import { env } from '@/lib/env.ts';
import { settings } from '@/lib/settings.ts';
import { TASKS, taskRows } from '@/lib/tasks.ts';
import { today } from '@/lib/usage.ts';
import { runTask, saveSetting, saveTerms } from '../actions.ts';
/** 사람이 정하는 것은 켜고 끄기와 한도뿐이다. 나머지는 예약 작업이 한다. */
export default async function Page() {
  await requireAdmin(); const [rows, s, use, terms, runs, chs] = await Promise.all([taskRows(), settings(), today(), q('select * from search_terms order by term'), q(`select * from task_runs order by started_at desc limit 20`), q(`select count(*) filter(where auto_publish) auto,count(*) filter(where role in ('own','trusted')) ok from channels where enabled`)]), sw = (on: boolean, t: string) => <label className="chk"><input type="checkbox" name="on" defaultChecked={on} />{t}</label>, n = (name: string, label: string, v: number, min: number, max: number) => <label>{label}<input name={name} type="number" defaultValue={v} min={min} max={max} required /></label>;
  return <><h1>자동화</h1><p className="adm-sub">작업 하나를 멈춰도 다른 작업은 그대로 돕니다. 바깥에 무언가를 쓰거나 저절로 공개하는 일은 꺼진 채로 시작합니다.</p>
    <section><h2>예약 작업</h2><Tasks rows={rows} full /></section>
    <div className="adm-two"><section><h2>새 영상 자동 게시</h2><p className="adm-sub">{s.autoPublish.on ? `켜짐. 자동 게시를 허용한 채널 ${chs[0].auto}곳에만 적용됩니다.` : '꺼짐. 새 영상은 모두 후보로 모입니다.'} 믿는 채널 {chs[0].ok}곳, <Link href="/admin/videos#channels">채널별로 정하기</Link></p><Form action={saveSetting.bind(null, 'autoPublish')} submit="저장">{sw(s.autoPublish.on, '규칙에 맞는 영상은 바로 공개')}<div className="adm-grid">{n('minSec', '가장 짧은 길이(초)', s.autoPublish.minSec, 0, 3600)}{n('maxSec', '가장 긴 길이(초)', s.autoPublish.maxSec, 60, 36000)}{n('perDay', '하루에 가장 많이', s.autoPublish.perDay, 1, 50)}</div><label>제목에 있으면 보류할 말<textarea name="block" rows={3} defaultValue={s.autoPublish.block.join(', ')} /></label></Form></section>
      <section><h2>공식 채널에 쓰기</h2><p className="adm-sub">꺼 두면 누가 눌러도 YouTube에 아무것도 쓰지 않습니다. 켜도 영상 빼기와 많은 변경은 늘 승인을 기다립니다.</p><Form action={saveSetting.bind(null, 'youtubeWrite')} submit="저장">{sw(s.youtubeWrite.on, '공식 채널 재생목록 쓰기 허용')}{n('maxOps', '승인 없이 한 번에 바꿀 수 있는 수', s.youtubeWrite.maxOps, 1, 50)}</Form>
        <h2>이상 알림</h2><p className="adm-sub">{env.telegram ? 'Telegram을 설정했습니다.' : 'TELEGRAM_BOT_TOKEN과 TELEGRAM_CHAT_ID를 설정하면 보냅니다.'} 같은 이상은 한 번만 알리고, 나아지면 한 번 더 알립니다.</p><Form action={saveSetting.bind(null, 'alerts')} submit="저장">{sw(s.alerts.on, 'Telegram으로 알림')}</Form></section>
      <section><h2>YouTube 사용량</h2><p className="adm-sub">오늘 {(use.units?.units ?? 0).toLocaleString()} / {s.budget.units.toLocaleString()} 단위, 검색 {use.search?.units ?? 0} / {s.budget.search}번. 한도에 닿으면 수집만 쉬고 공개 화면은 그대로입니다. 태평양 시간 자정에 다시 셉니다.</p><Form action={saveSetting.bind(null, 'budget')} submit="저장"><div className="adm-grid">{n('units', '하루 단위', s.budget.units, 100, 1_000_000)}{n('search', '하루 검색', s.budget.search, 0, 100)}</div></Form></section>
      <section><h2>AI 분류</h2><p className="adm-sub">{env.ai ? 'AI 연결을 설정했습니다.' : '자동 요청에는 AI_BASE_URL과 AI_MODEL이 필요합니다.'} 오늘 {use['ai-calls']?.units ?? 0}번, {(use['ai-tokens']?.units ?? 0).toLocaleString()}토큰. <Link href="/admin/ai">파일로 주고받기</Link></p><Form action={saveSetting.bind(null, 'ai')} submit="저장"><label>방식<select name="mode" defaultValue={s.ai.mode}><option value="rules">기본 규칙만</option><option value="file">파일로 주고받기</option><option value="auto">자동 요청</option></select></label><div className="adm-grid">{n('dailyCalls', '하루 요청', s.ai.dailyCalls, 0, 100)}{n('dailyTokens', '하루 토큰', s.ai.dailyTokens, 0, 2_000_000)}</div></Form></section>
      <section><h2>새 채널을 찾는 검색어</h2><p className="adm-sub">수요일마다 세 개씩 돌아가며 찾습니다. 찾은 채널은 꺼진 채로 기다립니다.</p><Form action={saveTerms} submit="저장"><label>한 줄에 하나<textarea name="terms" rows={8} defaultValue={terms.map(t => t.term).join('\n')} /></label></Form><Act run={runTask.bind(null, 'discover')}>지금 찾기</Act></section>
      <section><h2>최근 실행</h2>{runs.length ? <ul className="adm-log">{runs.map(r => <li key={r.id}><time>{when(r.started_at)}</time><b>{TASKS[r.task]?.title ?? r.task}</b><span data-bad={r.state === 'failed' || r.state === 'lost' ? '' : undefined}>{{ running: '실행 중', ok: told(r.stats) || '바뀐 것 없음', failed: r.error, lost: r.error }[r.state as string]}</span></li>)}</ul> : <p>아직 없습니다.</p>}</section></div></>;
}
