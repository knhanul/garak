import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Memo } from '@/components/Memo.tsx';
import { SoundDetail } from '@/components/SoundDetail.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { CopyLink } from '@/components/YouTubeLink.tsx';
import { getSound, getTechniques, similarClips } from '@/lib/data.ts';
import { wa } from '@/lib/format.ts';
type P = { params: Promise<{ id: string }>; searchParams: Promise<{ seg?: string }> };
const load = async (p: P) => { const { id } = await p.params; return /^AUD-\d{4}-\d{6}$/.test(id) ? getSound(id) : null; };
export async function generateMetadata(p: P): Promise<Metadata> { const s = await load(p); return s ? { title: `${s.title} ${s.instrumentName} 소리`, description: s.caption ?? undefined } : {}; }
export default async function Page(p: P) {
  const s = await load(p); if (!s) notFound(); const { seg } = await p.searchParams, first = seg === 'all' ? undefined : s.clips.find(c => c.id === seg) ?? s.clips[0];
  const [near, techs] = await Promise.all([first ? similarClips(first, 6) : [], getTechniques()]);
  return <div className="wrap page sound"><header className="page-head"><h1>{s.title}</h1><p>{s.instrumentName}{s.jangdan ? `, ${s.jangdan} 장단` : ''}{s.classification ? `, ${s.classification.split('>').pop()}` : ''}</p></header>
    <SoundDetail sound={s} clips={s.clips} initial={first?.id ?? null} listen={Object.fromEntries(techs.map(t => [t.slug, t.listen]))} />
    <div className="two">
      <section className="sec-in"><h2>이 소리는</h2>{s.caption && <p className="prose">{s.caption}</p>}{s.emotions.length > 0 && <><h3>듣는 사람들이 고른 느낌</h3><ul className="chips">{s.emotions.slice(0, 6).map(e => <li key={e.name}><Link href={`/sounds?emotion=${encodeURIComponent(e.name)}`}>{e.name}</Link></li>)}</ul><p className="hint">여러 사람이 중복으로 고른 결과예요. 정답은 아닙니다.</p></>}<Memo kind="audio" id={s.audioNo} /></section>
      {near.length > 0 && first && <section className="sec-in"><h2>{wa(first.techniqueName)} 같은 표현</h2><ul className="rows">{near.map(c => <SoundRow key={c.id} clip={c} action={<Link className="btn btn-quiet" href={`/compare?a=${first.id}&b=${c.id}`}>비교</Link>} />)}</ul></section>}
    </div>
    <section className="source"><h2>출처</h2><dl><dt>제공</dt><dd>{s.provider}</dd><dt>원제</dt><dd>{s.titleRaw}</dd>{s.itemTitle && <><dt>자료명</dt><dd>{s.itemTitle}</dd></>}<dt>이용조건</dt><dd><a href="https://www.kogl.or.kr/info/licenseType1.do" rel="noopener">{s.licenseName}</a></dd><dt>바꾼 점</dt><dd>{s.processing ?? '없음'}</dd><dt>자료번호</dt><dd className="num">{s.audioNo}</dd></dl><p><a href={s.sourceUrl} rel="noopener">원본 목록 보기</a></p><CopyLink url={`/sounds/${s.audioNo}`} label="이 소리 주소 복사" /></section>
  </div>;
}
