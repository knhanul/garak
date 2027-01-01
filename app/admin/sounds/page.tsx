import Link from 'next/link';
import { adminAudio } from '@/lib/admin.ts';
import { requireAdmin } from '@/lib/auth.ts';
import { getInstruments } from '@/lib/data.ts';
const ST = [['', '모두'], ['published', '공개'], ['ready', '공개할 수 있음'], ['blocked', '이용조건에 걸림'], ['review', '구간 검토'], ['failed', '변환 실패'], ['withdrawn', '회수']];
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireAdmin(); const sp = await searchParams, page = Math.max(1, Number(sp.page) || 1), [r, insts] = await Promise.all([adminAudio({ q: sp.q, state: sp.state, instrument: sp.instrument, page }), getInstruments()]), href = (o: Record<string, string>) => `/admin/sounds?${new URLSearchParams(Object.entries({ q: sp.q ?? '', state: sp.state ?? '', instrument: sp.instrument ?? '', ...o }).filter(([, v]) => v))}`;
  return <><h1>음원</h1><form className="adm-find"><input type="search" name="q" defaultValue={sp.q} placeholder="곡 이름이나 음원 번호" aria-label="곡 이름이나 음원 번호" /><select name="instrument" defaultValue={sp.instrument ?? ''} aria-label="악기"><option value="">모든 악기</option>{insts.map(i => <option key={i.slug} value={i.slug}>{i.name}</option>)}</select><input type="hidden" name="state" value={sp.state ?? ''} /><button className="btn btn-dark">찾기</button></form>
    <nav className="adm-tabs" aria-label="상태">{ST.map(([k, n]) => <Link key={k} href={href({ state: k })} aria-current={(sp.state ?? '') === k ? 'page' : undefined}>{n}</Link>)}</nav><p className="num">{r.total.toLocaleString()}건</p>
    <div className="adm-scroll"><table><thead><tr><th>곡</th><th>악기</th><th>이용조건</th><th>상태</th></tr></thead><tbody>{r.rows.map(a => <tr key={a.audio_no}><td><Link href={`/admin/sounds/${a.audio_no}`}><b>{a.title}</b></Link><span>{a.audio_no}</span></td><td>{a.instrument ?? '정하지 않음'}</td><td>{a.license_code ?? '모름'}</td><td>{a.publish_state === 'published' ? '공개' : a.publish_state === 'withdrawn' ? '회수' : a.why ?? '공개할 수 있음'}</td></tr>)}</tbody></table></div>
    <nav className="adm-page" aria-label="쪽">{page > 1 && <Link className="btn btn-line" href={href({ page: String(page - 1) })}>앞</Link>}{page * r.size < r.total && <Link className="btn btn-line" href={href({ page: String(page + 1) })}>다음</Link>}</nav></>;
}
