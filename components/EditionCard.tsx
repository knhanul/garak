import Link from 'next/link';
import { channelsOf, type EditionView } from '@/lib/editions.ts';
import { toItem } from '@/lib/queue.ts';
import { Thumb } from './Film.tsx';
import { SaveButton } from './Save.tsx';
import { PlayAll } from './TrackView.tsx';
/** 누니 국악이 엮은 목록. 영상은 여러 채널의 것이고, 이 화면 안에서 이어 듣는다. */
export function EditionCard({ edition: e, turn = 0 }: { edition: EditionView; turn?: number }) {
  const by = channelsOf(e.films), at = turn * 2 % e.films.length, face = [...e.films.slice(at), ...e.films.slice(0, at)].slice(0, 4); return <article className="pl"><Link href={`/listen/${e.slug}`} className="pl-hit"><span className="pl-face" data-n={face.length}>{face.map(v => <Thumb key={v.videoId} id={v.videoId} />)}</span><b>{e.title}</b></Link><p>{e.blurb}</p><p className="pl-by">{e.films.length}편, {by.slice(0, 2).join(', ')}{by.length > 2 && ` 외 ${by.length - 2}곳`}</p><div className="pl-act"><PlayAll items={e.films.map(toItem)} list={`pl:${e.slug}`} listTitle={e.title} className="btn btn-dark">이어 듣기</PlayAll><SaveButton kind="playlist" id={e.slug} label={e.title} /></div></article>;
}
