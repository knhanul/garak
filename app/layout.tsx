import type { Metadata, Viewport } from 'next';
import { Shell } from '@/components/Shell.tsx';
import { currentInstrument } from '@/lib/current.ts';
import { env } from '@/lib/env.ts';
import './fonts.css';
import './globals.css';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl), title: { default: '누니 가락', template: '%s | 누니 가락' }, description: '내 악기로 연주할 음악을 찾고, 국립국악원 음원으로 시김새를 귀로 비교합니다.',
  openGraph: { siteName: '누니 가락', locale: 'ko_KR', type: 'website', images: ['/photos/haegeum-1500.webp'] },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content' };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const { all, inst, chosen } = await currentInstrument();
  return <html lang="ko"><body><Shell instruments={all.map(({ slug, name, photo, family }) => ({ slug, name, photo, family }))} current={inst.slug} chosen={chosen}>{children}</Shell></body></html>;
}
