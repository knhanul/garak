import { Blocks } from './Blocks.tsx';
import { Photo, photo } from './Photo.tsx';
import { SaveButton } from './Save.tsx';
import { CopyLink } from './YouTubeLink.tsx';
import { getStories, resolveBlocks } from '@/lib/data.ts';
import type { Story } from '@/lib/types.ts';
/** 공개 화면과 관리자 미리보기가 같은 모양을 쓴다. */
export async function StoryView({ story: s }: { story: Story }) {
  const [{ clips, lists, films }, stories] = await Promise.all([resolveBlocks(s.blocks), getStories()]), cr = photo(s.photo ?? 'pyeonjong').credit;
  return <article className="story"><header className="story-head"><Photo name={s.photo ?? 'pyeonjong'} sizes="(min-width: 900px) 50vw, 100vw" priority /><div><h1>{s.title}</h1><p>{s.dek}</p></div></header>
    <div className="story-body"><Blocks blocks={s.blocks} clips={clips} lists={lists} films={films} stories={stories} /><footer className="story-foot"><SaveButton kind="story" id={s.slug} label={s.title} text /><CopyLink url={`/stories/${s.slug}`} label="이 글 공유" /><p>사진 {cr.provider} ‘{cr.title}’, {cr.license}. {cr.changes}.</p></footer></div></article>;
}
