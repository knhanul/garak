import { notFound } from 'next/navigation';
import { StoryView } from '@/components/StoryView.tsx';
import { currentUser } from '@/lib/auth.ts';
import { one } from '@/lib/db.ts';
import type { Story } from '@/lib/types.ts';
export const metadata = { title: '미리보기', robots: { index: false } };
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  if (!(await currentUser())?.isAdmin) notFound();
  const s = await one<Story>(`select s.slug,v.title,v.dek,v.photo,v.instrument_slugs as instruments,v.blocks,null as "publishedAt" from stories s join story_versions v on v.slug=s.slug and v.version=s.version where s.slug=$1`, [(await params).slug]); if (!s) notFound(); return <StoryView story={s} />;
}
