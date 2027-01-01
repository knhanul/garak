import { notFound } from 'next/navigation';
import { StoryEditor } from '@/components/admin/StoryEditor.tsx';
import photos from '@/config/photos.generated.json';
import { requireAdmin } from '@/lib/auth.ts';
import { getInstruments, getTechniques, resolveBlocks } from '@/lib/data.ts';
import { one, q } from '@/lib/db.ts';
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  await requireAdmin(); const slug = (await params).slug, s = await one('select s.*,v.title vt,v.dek vd,v.blocks,v.photo vp,v.instrument_slugs vi from stories s join story_versions v on v.slug=s.slug and v.version=s.version where s.slug=$1', [slug]); if (!s) notFound();
  const [versions, i, t, lists, stories, { clips }] = await Promise.all([q('select version,author,created_at,kept from story_versions where slug=$1 order by version desc limit 30', [slug]), getInstruments(), getTechniques(), q(`select p.slug,p.title,coalesce((select json_agg(json_build_object('id',video_id,'title',coalesce(title_edit,title)) order by position) from playlist_items where playlist_slug=p.slug and availability='ok'),'[]') as videos from playlists p where state='published' order by sort`), q(`select slug,title from stories where slug<>$1 and state='published' order by sort`, [slug]), resolveBlocks(s.blocks)]);
  return <StoryEditor key={s.version} slug={slug} state={s.state} version={s.version} published={s.published_version} stamp={s.updated_at.toISOString()} draft={{ title: s.vt, dek: s.vd, photo: s.vp ?? 'haegeum', instruments: s.vi, sort: s.sort, blocks: s.blocks }} clips={[...clips.values()]} versions={versions.map(v => ({ ...v, created_at: new Date(v.created_at).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'short', timeStyle: 'short' }) }))} instruments={i.map(({ slug, name }) => ({ slug, name }))} techniques={t.map(({ slug, name }) => ({ slug, name }))} lists={lists} stories={stories} photos={Object.entries(photos).map(([k, p]) => ({ key: k, alt: p.alt }))} />;
}
