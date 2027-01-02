'use client';
import { player } from '@/lib/player.ts';
import { clock } from '@/lib/format.ts';
import { ago, channelName, filmUrl, thumb, type Film } from '@/lib/video.ts';
import { tube } from '@/lib/tube.ts';
import { toItem } from '@/lib/queue.ts';
import { videoUrl } from '@/lib/format.ts';
import { Icon } from './Icon.tsx';
import { AddButton, SaveButton } from './Save.tsx';
/** 공식 썸네일 그대로. 자르지 않고 글자나 단추를 얹지 않는다. */
export function Thumb({ id, size = 'mq', sizes, priority }: { id: string; size?: 'mq' | 'hq720'; sizes?: string; priority?: boolean }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img className="thumb" src={thumb(id)} srcSet={size === 'hq720' ? `${thumb(id)} 320w, ${thumb(id, 'hq720')} 1280w` : undefined} sizes={size === 'hq720' ? sizes : undefined} width={320} height={180} alt="" loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : undefined} decoding="async" referrerPolicy="strict-origin-when-cross-origin" />;
}
/** 표준 주소 하나로 PC는 새 탭, 휴대폰은 설치된 YouTube 앱이 이어받는다. */
export function FilmLink({ id, list, children, className }: { id: string; list?: string; children: React.ReactNode; className?: string }) {
  return <a className={className} href={list ? videoUrl(id, list) : filmUrl(id)} rel="noopener" data-youtube-link onClick={e => { player.pause(); tube.pause(); if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) e.currentTarget.target = '_blank'; else e.currentTarget.removeAttribute('target'); }}>{children}</a>;
}

/** 썸네일을 누르면 여기서 보고, 바깥 화살표를 누르면 YouTube로 간다. 퍼갈 수 없는 영상은 바로 YouTube로 보낸다. */
export function FilmHit({ film: f, children, className }: { film: Film; children: React.ReactNode; className?: string }) {
  return f.embeddable ? <button type="button" className={className} onClick={() => tube.open([toItem(f)])} aria-haspopup="dialog">{children}</button> : <FilmLink id={f.videoId} className={className}>{children}</FilmLink>;
}
export function FilmMeta({ film: f }: { film: Film }) { return <span className="film-meta"><span>{channelName(f.channel)}</span>{f.duration ? <span className="num">{clock(f.duration)}</span> : null}{f.publishedAt && <span className="num">{ago(f.publishedAt)}</span>}</span>; }
export function FilmCard({ film: f, tags, big, note = true, why }: { film: Film; tags?: string[]; big?: boolean; note?: boolean; why?: string }) {
  return <article className="film" data-big={big ? '' : undefined}>
    <FilmHit film={f} className="film-hit"><Thumb id={f.videoId} size={big ? 'hq720' : 'mq'} sizes="(min-width: 900px) 50vw, 100vw" /><span className="film-name">{why && <span className="film-why">{why}</span>}<b title={f.sourceTitle}>{f.title}</b><FilmMeta film={f} />{big && note && f.note && <span className="film-note">{f.note}</span>}</span><span className="sr">{f.embeddable ? '이 화면에서 보기' : 'YouTube에서 보기'}</span></FilmHit>
    {!big && note && f.note && <p className="film-note">{f.note}</p>}
    <div className="film-act">{tags && tags.length > 0 && <span className="film-tags">{tags.join(', ')}</span>}<FilmLink id={f.videoId} className="film-out"><span>YouTube<span className="film-more">에서 보기</span></span><Icon name="out" size={18} /><span className="sr"> {f.title}</span></FilmLink><AddButton items={[toItem(f)]} /><SaveButton kind="video" id={`v/${f.videoId}`} label={f.title} /></div>
  </article>;
}
