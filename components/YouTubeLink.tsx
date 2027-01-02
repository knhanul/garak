'use client';
import { useState } from 'react';
import { player } from '@/lib/player.ts';
import { playlistUrl, videoUrl } from '@/lib/format.ts';
import { tube } from '@/lib/tube.ts';
import { Icon } from './Icon.tsx';
/** 표준 HTTPS 링크. 휴대폰에서는 같은 창으로 열어야 설치된 앱이 바로 이어받는다. */
export function YouTubeLink({ list, video, children, className }: { list: string; video?: string; children: React.ReactNode; className?: string }) {
  return <a className={className} href={video ? videoUrl(video, list) : playlistUrl(list)} rel="noopener" data-youtube-link
    onClick={e => { player.pause(); tube.pause(); if (window.matchMedia('(hover: hover) and (pointer: fine)').matches) e.currentTarget.target = '_blank'; else e.currentTarget.removeAttribute('target'); }}>{children}</a>;
}
export function CopyLink({ url, label = '목록 링크 복사', className = 'btn btn-quiet' }: { url: string; label?: string; className?: string }) {
  const [s, set] = useState<'' | 'ok' | 'no'>('');
  return <><button type="button" className={className} onClick={async () => { try { await navigator.clipboard.writeText(new URL(url, location.href).href); set('ok'); } catch { set('no'); } setTimeout(() => set(''), 4000); }}><Icon name={s === 'ok' ? 'check' : 'link'} />{s === 'ok' ? '복사했어요' : label}</button>
    {s === 'no' && <span className="copy-fallback" role="status">길게 눌러 복사하세요<input readOnly value={url} onFocus={e => e.target.select()} aria-label="복사할 주소" /></span>}</>;
}
