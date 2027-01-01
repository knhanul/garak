'use client';
import { player } from '@/lib/player.ts';
import { clock } from '@/lib/format.ts';
import { ago, channelName, embedUrl, filmUrl, thumb, type Film } from '@/lib/video.ts';
import { useWatch, watch } from '@/lib/watch.ts';
import { videoUrl } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { SaveButton } from './Save.tsx';
import { Sheet } from './Sheet.tsx';
/** 공식 썸네일 그대로. 자르지 않고 글자나 단추를 얹지 않는다. */
export function Thumb({ id, size = 'mq', sizes, priority }: { id: string; size?: 'mq' | 'hq720'; sizes?: string; priority?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="thumb" src={thumb(id)} srcSet={size === 'hq720' ? `${thumb(id)} 320w, ${thumb(id, 'hq720')} 1280w` : undefined} sizes={size === 'hq720' ? sizes : undefined} width={320} height={180} alt="" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" referrerPolicy="strict-origin-when-cross-origin" />;
}
/** 표준 주소 하나로 PC는 새 탭, 휴대폰은 설치된 YouTube 앱이 이어받는다. */
export function FilmLink({ id, list, children, className }: { id: string; list?: string; children: React.ReactNode; className?: string }) {
  return <a className={className} href={list ? videoUrl(id, list) : filmUrl(id)} rel="noopener" data-youtube-link onClick={e => { player.pause(); if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) e.currentTarget.target = '_blank'; else e.currentTarget.removeAttribute('target'); }}>{children}</a>;
}
const open = (f: Film) => watch.open({ videoId: f.videoId, title: f.title, channel: channelName(f.channel), note: f.note });
/** 썸네일을 누르면 여기서 보고, 바깥 화살표를 누르면 YouTube로 간다. 퍼갈 수 없는 영상은 바로 YouTube로 보낸다. */
export function FilmHit({ film: f, children, className }: { film: Film; children: React.ReactNode; className?: string }) {
  return f.embeddable ? <button type="button" className={className} onClick={() => open(f)} aria-haspopup="dialog">{children}</button> : <FilmLink id={f.videoId} className={className}>{children}</FilmLink>;
}
export function FilmMeta({ film: f }: { film: Film }) { return <span className="film-meta"><span>{channelName(f.channel)}</span>{f.duration ? <span className="num">{clock(f.duration)}</span> : null}{f.publishedAt && <span className="num">{ago(f.publishedAt)}</span>}</span>; }
export function FilmCard({ film: f, tags, big, note = true }: { film: Film; tags?: string[]; big?: boolean; note?: boolean }) {
  return <article className="film" data-big={big ? '' : undefined}>
    <FilmHit film={f} className="film-hit"><Thumb id={f.videoId} size={big ? 'hq720' : 'mq'} sizes="(min-width: 900px) 50vw, 100vw" /><span className="film-name"><b title={f.sourceTitle}>{f.title}</b><FilmMeta film={f} />{big && note && f.note && <span className="film-note">{f.note}</span>}</span><span className="sr">{f.embeddable ? '이 화면에서 보기' : 'YouTube에서 보기'}</span></FilmHit>
    {!big && note && f.note && <p className="film-note">{f.note}</p>}
    <div className="film-act">{tags && tags.length > 0 && <span className="film-tags">{tags.join(', ')}</span>}<FilmLink id={f.videoId} className="film-out"><span>YouTube에서 보기</span><Icon name="out" size={18} /><span className="sr"> {f.title}</span></FilmLink><SaveButton kind="video" id={`v/${f.videoId}`} label={f.title} /></div>
  </article>;
}
export function WatchDialog() {
  const w = useWatch();
  return <Sheet open={!!w} onClose={() => watch.close()} title={w?.title ?? '영상'} className="watch">{w && <><div className="embed"><iframe data-youtube src={embedUrl(w.videoId, w.list)} title={w.title} allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen /></div>
    <p className="watch-by">{w.channel}{w.listTitle && `, 재생목록 ‘${w.listTitle}’`}</p>{w.note && <p>{w.note}</p>}
    <div className="watch-act"><FilmLink id={w.videoId} list={w.list} className="btn btn-main"><Icon name="out" />YouTube에서 보기</FilmLink><SaveButton kind="video" id={`v/${w.videoId}`} label={w.title} text /></div><p className="hint">영상이 나오지 않으면 YouTube에서 여세요. 광고와 화면 끄고 듣기는 YouTube 앱과 계정 설정을 따릅니다.</p></>}</Sheet>;
}
