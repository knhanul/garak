import type { Metadata } from 'next';
import { GenreDial } from '@/components/GenreDial.tsx';
import { genreSamples, genreStats } from '@/lib/portal.ts';
export const metadata: Metadata = { title: '갈래·장르', description: '산조, 판소리, 민요, 정악, 정가, 시나위, 풍물, 창작국악을 소리로 먼저 만납니다.' };
export default async function Page() {
  const [stats, samples] = await Promise.all([genreStats(), genreSamples()]);
  return <div className="wrap page"><header className="page-head"><h1>어떤 국악을 들을까요</h1><p>단추를 누르면 국립국악원 음원이 바로 들리고, 이름을 누르면 영상과 재생목록까지 이어집니다.</p></header><GenreDial heading="h2" items={stats.map(g => ({ slug: g.slug, name: g.name, line: g.line, films: g.films, sounds: g.sounds, clip: samples.get(g.slug) ?? null }))} /></div>;
}
