import Link from 'next/link';
import { Form } from '@/components/admin/Act.tsx';
import { requireAdmin } from '@/lib/auth.ts';
import { q } from '@/lib/db.ts';
import { TEMPLATES } from '@/lib/templates.ts';
import { newStory } from '../actions.ts';
export default async function Page() {
  await requireAdmin(); const rows = await q('select * from stories order by sort,slug');
  return <><h1>글</h1><ul className="adm-rows">{rows.map(r => <li key={r.slug}><div><Link href={`/admin/stories/${r.slug}`}><b>{r.title}</b></Link><span>{{ draft: '초안', published: new Date(r.published_at) > new Date() ? `${new Date(r.published_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'medium', timeStyle: 'short' })} 예약` : r.version !== r.published_version ? '공개 중, 고치는 초안 있음' : '공개', withdrawn: '내림' }[r.state as string]}</span></div><Link className="btn btn-line" href={`/admin/stories/${r.slug}`}>고치기</Link></li>)}</ul><h2>새 글</h2><Form action={newStory} submit="만들기" className="adm-grid"><label>제목<input name="title" required /></label><label>주소 이름<input name="slug" required pattern="[a-z0-9\-]{3,60}" placeholder="first-nonghyeon" /></label><label className="wide">글의 형식<select name="template">{TEMPLATES.map(t => <option key={t.key} value={t.key}>{t.name}. {t.ask}</option>)}</select></label></Form></>;
}
