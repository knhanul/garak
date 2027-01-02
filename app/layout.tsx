import type { Metadata, Viewport } from 'next';
import { Shell } from '@/components/Shell.tsx';
import { currentUser } from '@/lib/auth.ts';
import { taste } from '@/lib/current.ts';
import { env } from '@/lib/env.ts';
import { shellFacts } from '@/lib/portal.ts';
import './fonts.css';
import './globals.css';
import './portal.css';
export const dynamic = 'force-dynamic';
const DESC = '국악 영상과 공연 소식, 갈래와 악기, 국립국악원 음원까지 한곳에서 만나고 나만의 목록으로 이어 듣는 국악 포털입니다.';
export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl), applicationName: '누니 국악', title: { default: '누니 국악 | 우리의 소리, 나만의 가락.', template: '%s | 누니 국악' }, description: DESC, manifest: '/manifest.webmanifest', icons: { icon: [{ url: '/icon.svg', type: 'image/svg+xml' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }], apple: '/apple-icon.png' },
  openGraph: { siteName: '누니 국악', title: '누니 국악 NUNI GUGAK', description: DESC, locale: 'ko_KR', type: 'website', images: [{ url: '/og.png', width: 1200, height: 630, alt: '누니 국악. 우리의 소리, 나만의 가락.' }] }, twitter: { card: 'summary_large_image' },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content', themeColor: '#f8f8f4' };
export default async function Layout({ children }: { children: React.ReactNode }) {
  const [t, f, u] = await Promise.all([taste(), shellFacts(), currentUser()]);
  return <html lang="ko"><body><Shell who={u && { nickname: u.nickname, isAdmin: u.isAdmin }} movedTo={env.siteMovedTo} tv={f.tv} options={{ taste: t.likes, regions: f.regions, channels: f.channels, instruments: t.all.map(i => ({ slug: i.slug, name: i.name, class: i.class })) }}>{children}</Shell></body></html>;
}
