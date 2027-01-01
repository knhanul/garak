import type { Metadata, Viewport } from 'next';
import { Shell } from '@/components/Shell.tsx';
import { env } from '@/lib/env.ts';
import './fonts.css';
import './globals.css';
import './portal.css';
export const dynamic = 'force-dynamic';
export const metadata: Metadata = {
  metadataBase: new URL(env.siteUrl), title: { default: '누니 가락, 국악 포털', template: '%s | 누니 가락' }, description: '국악 영상과 공연 소식, 갈래와 악기, 국립국악원 음원까지 한곳에서 만나는 국악 포털입니다.',
  openGraph: { siteName: '누니 가락', locale: 'ko_KR', type: 'website', images: ['/photos/pyeonjong-1500.webp'] },
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', interactiveWidget: 'resizes-content' };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="ko"><body><Shell>{children}</Shell></body></html>;
}
