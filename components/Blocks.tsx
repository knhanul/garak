import Link from 'next/link';
import type { Block, Clip, Playlist, Story } from '@/lib/types.ts';
import { Icon } from './Icon.tsx';
import { PairPlayer } from './PairPlayer.tsx';
import { PlayClip } from './PlayClip.tsx';
import { PitchLine } from './PitchLine.tsx';
import type { Film } from '@/lib/video.ts';
import { FilmCard } from './Film.tsx';
import { SoundRow } from './SoundRow.tsx';
import { TrackRow } from './TrackRow.tsx';
import { YouTubeLink } from './YouTubeLink.tsx';
export function Blocks({ blocks, clips, lists, films, stories = [] }: { films?: Map<string, Film>; blocks: Block[]; clips: Map<string, Clip>; lists: Map<string, Playlist | null>; stories?: Pick<Story, 'slug' | 'title' | 'dek'>[] }) {
  return <>{blocks.map((b, i) => {
    switch (b.type) {
      case 'text': return <p key={i}>{b.text}</p>; case 'heading': return <h2 key={i}>{b.text}</h2>; case 'quote': return <blockquote key={i}>{b.text}</blockquote>;
      case 'segment': { const c = clips.get(b.segmentId); return c ? <figure key={i} className="b-clip"><div className="b-line"><PitchLine clip={c} mode="context" /></div><div className="b-clip-act"><PlayClip clip={c} mode="segment" className="btn btn-main">이 구간 듣기</PlayClip><PlayClip clip={c} mode="context" className="btn btn-line">앞뒤까지 듣기</PlayClip></div><figcaption>{b.note && <>{b.note} </>}<Link href={`/sounds/${c.audioNo}?seg=${c.id}`}>{c.instrumentName} {c.title}</Link></figcaption></figure> : <p key={i} className="gone">이 소리는 지금 공개하지 않아요.</p>; }
      case 'track': { const c = clips.get(b.audioNo); return c ? <figure key={i} className="b-track"><ul className="rows"><SoundRow clip={c} /></ul>{b.note && <figcaption>{b.note}</figcaption>}</figure> : <p key={i} className="gone">이 곡은 지금 공개하지 않아요.</p>; }
      case 'pair': { const A = clips.get(b.a), B = clips.get(b.b); return A && B ? <figure key={i} className="b-pair"><PairPlayer a={A} b={B} /><figcaption>{b.note} <Link href={`/compare?a=${A.id}&b=${B.id}`}>느리게, 반복해서 비교하기</Link></figcaption></figure> : <p key={i} className="gone">이 비교에 쓴 소리는 지금 공개하지 않아요.</p>; }
      case 'playlist': { const l = lists.get(b.playlist); return l ? <figure key={i} className="b-list"><p><b>{l.title}</b>{b.note && <span>{b.note}</span>}</p><YouTubeLink list={l.youtubeId} className="btn btn-main"><Icon name="play" />YouTube에서 전체 듣기</YouTubeLink></figure> : null; }
      case 'video': { if (b.playlist === 'v') { const f = films?.get(b.videoId); return f ? <figure key={i} className="b-film"><FilmCard film={f} big note={false} />{b.note && <figcaption>{b.note}</figcaption>}</figure> : <p key={i} className="gone">이 영상은 지금 볼 수 없어요.</p>; } const l = lists.get(b.playlist), v = l?.items.find(x => x.videoId === b.videoId); return l && v ? <figure key={i} className="b-video"><ol className="tracks"><TrackRow list={l} v={v} /></ol>{b.note && <figcaption>{b.note}</figcaption>}</figure> : null; }
      case 'story': { const s = stories.find(x => x.slug === b.slug); return s ? <p key={i} className="b-next"><Link href={`/stories/${s.slug}`}><b>{s.title}</b>{s.dek}</Link></p> : null; }
      case 'instrument': return <p key={i} className="b-next"><Link href={`/instruments/${b.slug}`}><b>{b.text ?? '이 악기 둘러보기'}</b></Link></p>;
      case 'source': return <p key={i} className="b-source">{b.url ? <a href={b.url} rel="noopener">{b.text}</a> : b.text}</p>;
    }
  })}</>;
}
