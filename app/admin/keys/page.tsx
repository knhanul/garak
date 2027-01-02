import Link from 'next/link';
import { Act, Choices } from '@/components/admin/Act.tsx';
import { when } from '@/components/admin/Tasks.tsx';
import { requireAdmin } from '@/lib/auth.ts';
import { cultureStates } from '@/lib/connect.ts';
import { env } from '@/lib/env.ts';
import { keyStates, type KeyState } from '@/lib/keys.ts';
import { canWrite } from '@/lib/youtube.ts';
import { dropCultureKey, dropKeys, saveChannelId, saveClient, saveCultureKey, saveKopis, saveYouTubeKey } from '../actions.ts';
const said = (k: KeyState) => ({ admin: `등록함${k.tail && `, 끝 네 글자 ${k.tail}`}. ${when(k.at)}, ${k.by}`, server: `서버 파일에 있는 값을 씁니다${k.tail && `, 끝 네 글자 ${k.tail}`}`, none: '아직 없음', broken: '서버의 열쇠가 바뀌어 열 수 없습니다. 다시 넣어 주세요' })[k.from], on = (k: KeyState) => k.from === 'admin' || k.from === 'server';
const Secret = ({ name, label, hint, required = true }: { name: string; label: string; hint?: string; required?: boolean }) => <label>{label}<input name={name} type="password" autoComplete="new-password" spellCheck={false} maxLength={500} required={required} placeholder={hint} /></label>, SAVE: [string, string, string][] = [['save', '확인하고 저장', 'btn-main']];
const Key = ({ title, k, children, drop, why }: { title: string; k: KeyState; children: React.ReactNode; drop: string[]; why: React.ReactNode }) => <section className="key"><h3>{title}<i className="dot" data-on={on(k)} /></h3><p className="key-now">{said(k)}</p><p className="adm-sub">{why}</p>{children}{(k.from === 'admin' || k.from === 'broken') && <Act className="btn btn-quiet" run={dropKeys.bind(null, drop)} confirm="이 키를 지울까요?">지우기</Act>}</section>;
/** 바깥 서비스의 키를 등록하는 곳. 저장한 값은 다시 보여 주지 않는다. */
export default async function Page() {
  await requireAdmin(); const [k, cs, write] = await Promise.all([keyStates(), cultureStates(), canWrite()]), locked = env.tokenKey.length < 32;
  const fields = (c?: typeof cs[number]) => <><label>이름<input name="label" defaultValue={c?.label ?? '국립국악원 공연정보'} maxLength={40} required /></label><Secret name="key" label="서비스키" required={!c} hint={c ? '바꿀 때만 넣으세요' : undefined} /><label>요청 주소<input name="url" type="text" inputMode="url" defaultValue={c?.url} maxLength={500} placeholder="https://api.kcisa.kr/openapi/…/request" autoComplete="off" spellCheck={false} /></label></>;
  return <><h1>연결</h1><p className="adm-sub">저장하기 전에 키가 맞는지 한 번 확인합니다. 저장하면 몇 초 안에 쓰이고, 값은 암호로 잠가 다시 보여 주지 않습니다.</p>
    {locked && <div className="say" data-ok={false} role="alert"><p>서버에 TOKEN_KEY가 없어 키를 저장할 수 없습니다.</p></div>}
    <section><h2>문화데이터광장</h2><p className="adm-sub">API마다 서비스키와 요청 주소가 한 벌입니다. 요청 주소는 <a href="https://www.culture.go.kr/data/main/main.do" target="_blank" rel="noreferrer">문화데이터광장</a>에서 신청한 API의 상세 화면에 적혀 있습니다. 주소를 아직 모르면 키만 먼저 저장해도 됩니다.</p>
      {cs.map(c => <section className="key" key={c.id}><h3>{c.label}<i className="dot" data-on={!!c.url && !c.broken} /></h3><p className="key-now">{c.broken ? '서버의 열쇠가 바뀌어 열 수 없습니다. 서비스키를 다시 넣어 주세요' : `서비스키 등록함${c.tail && `, 끝 네 글자 ${c.tail}`}. ${when(c.at)}, ${c.by}`}</p><p className="adm-sub">{!c.url ? '요청 주소를 넣으면 공연을 모으기 시작합니다.' : c.found ? `${when(c.found)}에 앞으로 있을 공연 ${c.total}회를 읽었습니다.` : '아직 전체를 모으지 않았습니다.'}</p><Choices action={saveCultureKey.bind(null, c.id)} buttons={SAVE}>{fields(c)}</Choices><Act className="btn btn-quiet" run={dropCultureKey.bind(null, c.id)} confirm="이 연결을 지울까요?">지우기</Act></section>)}
      {cs.length ? <details className="key-more"><summary>다른 API 더하기</summary><Choices clear action={saveCultureKey.bind(null, null)} buttons={SAVE}>{fields()}</Choices></details> : <section className="key"><Choices clear action={saveCultureKey.bind(null, null)} buttons={SAVE}>{fields()}</Choices></section>}</section>
    <section><h2>공연예술통합전산망(KOPIS)</h2><Key title="서비스키" k={k.KOPIS_API_KEY} drop={['KOPIS_API_KEY']} why="키만 있으면 됩니다. 전국 국악 공연을 날마다 모읍니다."><Choices clear action={saveKopis} buttons={SAVE}><Secret name="key" label="서비스키" /></Choices></Key></section>
    <section><h2>YouTube</h2>
      <Key title="API 키" k={k.YOUTUBE_API_KEY} drop={['YOUTUBE_API_KEY']} why={<>영상 길이와 재생 상태를 확인하고 새 영상을 빠짐없이 모읍니다. <a href="https://console.cloud.google.com/apis/credentials" target="_blank" rel="noreferrer">Google Cloud의 사용자 인증 정보</a>에서 만들고, YouTube Data API v3를 켜 두세요.</>}><Choices clear action={saveYouTubeKey} buttons={SAVE}><Secret name="key" label="API 키" /></Choices></Key>
      <Key title="공식 채널 ID" k={k.YOUTUBE_CHANNEL_ID} drop={['YOUTUBE_CHANNEL_ID']} why="재생목록을 내보낼 채널입니다. YouTube 스튜디오의 설정 > 채널 > 고급 설정에 있으며 UC로 시작합니다."><Choices clear action={saveChannelId} buttons={SAVE}><label>채널 ID<input name="key" required maxLength={120} placeholder="UC…" autoComplete="off" spellCheck={false} /></label></Choices></Key>
      <Key title="OAuth 클라이언트" k={k.YOUTUBE_OAUTH_CLIENT_ID.from === 'none' ? k.YOUTUBE_OAUTH_CLIENT_ID : k.YOUTUBE_OAUTH_CLIENT_SECRET} drop={['YOUTUBE_OAUTH_CLIENT_ID', 'YOUTUBE_OAUTH_CLIENT_SECRET']} why={<>공식 채널에 재생목록을 만들 때만 필요합니다. ‘웹 애플리케이션’으로 만들고 승인된 리디렉션 URI에 <code>{env.siteUrl}/auth/youtube/callback</code>을 넣으세요.</>}><Choices clear action={saveClient} buttons={SAVE}><label>클라이언트 ID<input name="id" required maxLength={300} placeholder="….apps.googleusercontent.com" autoComplete="off" spellCheck={false} /></label><Secret name="secret" label="클라이언트 보안 비밀" /></Choices></Key>
      <p className="adm-sub">{write ? '공식 채널이 연결돼 있습니다.' : '세 가지를 모두 넣은 뒤 공식 채널을 연결합니다.'} <Link href="/admin/youtube">편성·YouTube로 가기</Link></p></section></>;
}
