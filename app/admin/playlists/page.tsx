import Link from 'next/link';
import { Form } from '@/components/admin/Act.tsx';
import { requireAdmin } from '@/lib/auth.ts';
import { q } from '@/lib/db.ts';
import { addPlaylist } from '../actions.ts';
export default async function Page() {
  await requireAdmin(); const rows = await q('select slug,title,state,item_count,checked_at,verify_method,last_error,managed from playlists order by sort,slug');
  return <><h1>재생목록</h1><ul className="adm-rows">{rows.map(r => <li key={r.slug}><div><Link href={`/admin/playlists/${r.slug}`}><b>{r.title}</b></Link><span>{{ draft: '초안', published: '공개', withdrawn: '내림' }[r.state as string]}{r.item_count ? `, ${r.item_count}곡` : ''}{r.managed ? ', 관리 채널' : ''}. {r.last_error ?? (r.checked_at ? `${new Date(r.checked_at).toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul' })} 확인` : '아직 확인하지 않음')}</span></div><Link className="btn btn-line" href={`/admin/playlists/${r.slug}`}>열기</Link></li>)}</ul>
    <h2>목록 등록</h2><Form action={addPlaylist} submit="등록" className="adm-grid"><label className="wide">YouTube 재생목록 주소<input name="url" required placeholder="https://www.youtube.com/playlist?list=" /></label><label>제목<input name="title" required /></label><label>주소 이름<input name="slug" required pattern="[a-z0-9\-]{3,60}" placeholder="haegeum-drama" /></label></Form></>;
}
