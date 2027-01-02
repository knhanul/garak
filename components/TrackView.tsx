'use client';
import { watch, type Watching } from '@/lib/watch.ts';
import { Thumb } from './Film.tsx';
export function TrackView(w: Watching) { return <button type="button" className="track-shot" onClick={() => watch.open(w)} aria-haspopup="dialog" aria-label={`${w.title}, 이 화면에서 보기`}><Thumb id={w.videoId} /></button>; }
