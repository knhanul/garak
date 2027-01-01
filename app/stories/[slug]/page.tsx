import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { StoryView } from '@/components/StoryView.tsx';
import { getStory } from '@/lib/data.ts';
type P = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: P): Promise<Metadata> { const s = await getStory((await params).slug); return s ? { title: s.title, description: s.dek } : {}; }
export default async function Page({ params }: P) { const s = await getStory((await params).slug); if (!s) notFound(); return <StoryView story={s} />; }
