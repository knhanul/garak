import { PairEdit } from '@/components/admin/PairEdit.tsx';
import { requireAdmin } from '@/lib/auth.ts';
import { getClips, getInstruments, getTechniques } from '@/lib/data.ts';
import { q } from '@/lib/db.ts';
export default async function Page() {
  await requireAdmin(); const [rows, i, t] = await Promise.all([q('select * from pairs order by sort,id'), getInstruments(), getTechniques()]), by = new Map((await getClips(rows.flatMap(r => [r.segment_a, r.segment_b]))).map(c => [c.id, c])), n = { instruments: i.map(({ slug, name }) => ({ slug, name })), techniques: t.map(({ slug, name }) => ({ slug, name })) };
  return <><h1>두 소리 비교</h1><p className="adm-sub">공개한 묶음이 날짜에 따라 하나씩 홈에 올라갑니다.</p>{rows.map(r => <PairEdit key={r.id} id={r.id} title={r.title} note={r.note} a={by.get(r.segment_a) ?? null} b={by.get(r.segment_b) ?? null} state={r.state} sort={r.sort} {...n} />)}<h2>새 비교</h2><PairEdit key={`new${rows.length}`} id={null} title="" note="" a={null} b={null} state="draft" sort={rows.length} {...n} /></>;
}
