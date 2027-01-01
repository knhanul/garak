import Link from 'next/link';
import { Icon } from '@/components/Icon.tsx';
import { PairPlayer } from '@/components/PairPlayer.tsx';
import { Photo } from '@/components/Photo.tsx';
import { PlayClip } from '@/components/PlayClip.tsx';
import { SoundRow } from '@/components/SoundRow.tsx';
import { breakTitle } from '@/components/breakTitle.tsx';
import { Stage } from '@/components/Stage.tsx';
import { TrackRow } from '@/components/TrackRow.tsx';
import { YouTubeLink } from '@/components/YouTubeLink.tsx';
import { currentInstrument } from '@/lib/current.ts';
import { getPairs, getPlaylists, getStories, searchClips, similarClips, todayPair, dayNo } from '@/lib/data.ts';
import { eul, euro } from '@/lib/format.ts';
import { mix } from '@/lib/recommend.ts';

export default async function Home() {
  const { inst, all, chosen } = await currentInstrument();
  const [lists, pair, stories, main] = await Promise.all([getPlaylists({ instrument: inst.slug }), todayPair(inst.slug), getStories(), searchClips({ instrument: inst.slug, size: 40 })]);
  const list = lists[0], anchor = pair?.a ?? main.clips[0], day = dayNo();
  const related = anchor ? (await similarClips(anchor, 20)).filter(c => c.instrument !== inst.slug) : [];
  const turn = <T,>(xs: T[]) => xs.length ? [...xs.slice(day % xs.length), ...xs.slice(0, day % xs.length)] : xs;
  const fresh = turn(all.filter(i => i.slug !== inst.slug && i.sounds > 0))[0], freshClips = fresh ? (await searchClips({ instrument: fresh.slug, size: 12 })).clips : [], freshPair = fresh ? (await getPairs(fresh.slug))[0] : null;
  const picks = mix(turn(main.clips), related, freshClips, c => c.audioNo);
  const story = stories.find(s => s.instruments.includes(inst.slug)) ?? stories[0], tracks = list?.items.filter(i => i.featured && i.availability === 'ok').slice(0, 5) ?? [];
  return <>
    <div className="first">
      <Stage inst={inst}>
        <h1>{list ? breakTitle(list.title) : inst.tagline}</h1>
        {list ? <><p className="stage-sub">{list.itemCount ? `${list.itemCount}곡을 처음부터 이어서` : list.channelTitle ? `${list.channelTitle} 재생목록` : '재생목록을 처음부터 이어서'}</p><YouTubeLink list={list.youtubeId} className="btn btn-main stage-go"><Icon name="play" />YouTube에서 전체 듣기</YouTubeLink></>
          : anchor ? <><p className="stage-sub">국립국악원 음원 {inst.sounds}개가 준비되어 있어요</p><PlayClip clip={anchor} className="btn btn-main stage-go">이 구간 듣기</PlayClip></> : <><p className="stage-sub">이 악기의 소리를 준비하고 있어요</p><Link href="/listen" className="btn btn-main stage-go">다른 악기 듣기</Link></>}
      </Stage>
      {pair && <section className="today"><h2>{pair.title}</h2><PairPlayer a={pair.a} b={pair.b} /><p className="today-note">{pair.note}</p><Link className="more" href={`/compare?a=${pair.a.id}&b=${pair.b.id}`}>느리게, 반복해서 비교하기</Link></section>}
    </div>
    {list && tracks.length > 0 && <section className="wrap sec sec-split"><div className="sec-head"><h2>이 목록에서 먼저 들을 곡</h2><p>{list.blurb}</p><Link className="more" href={`/listen/${list.slug}`}>목록 전체 보기</Link></div><ol className="tracks">{tracks.map(v => <TrackRow key={v.videoId} list={list} v={v} />)}</ol></section>}
    {story && <section className="feature"><Link href={`/stories/${story.slug}`}><Photo name={story.photo ?? inst.photo} sizes="(min-width: 900px) 58vw, 100vw" decorative /><div><h2>{story.title}</h2><p>{story.dek}</p></div></Link></section>}
    {picks.length > 0 && <section className="wrap sec sec-split"><div className="sec-head"><h2>{chosen ? `${eul(inst.name)} 위한 소리` : `오늘의 악기 ${inst.name}`}</h2><p>국립국악원 음원에서 시김새가 또렷한 구간을 골라 이었습니다.</p><Link className="more" href={`/sounds?instrument=${inst.slug}`}>{inst.name} 소리 모두 보기</Link></div>
      <ul className="rows">{picks.map(({ item, from }) => <SoundRow key={item.id} clip={item} reason={from === 'related' && anchor ? `${anchor.instrumentName} ${anchor.techniqueName}과 같은 표현이에요` : from === 'fresh' ? `오늘 새로 만나는 악기 ${item.instrumentName}` : undefined} />)}</ul></section>}
    {fresh && <section className="other" style={{ '--tone': '#111626' } as React.CSSProperties}><div className="wrap other-in"><Photo name={fresh.photo} sizes="(min-width: 900px) 45vw, 100vw" /><div className="other-copy"><h2>오늘은 {euro(fresh.name)} 건너가 볼까요</h2><p>{fresh.intro}</p>{freshPair ? <PairPlayer a={freshPair.a} b={freshPair.b} /> : freshClips[0] && <PlayClip clip={freshClips[0]} className="btn btn-lime">{fresh.name} 소리 듣기</PlayClip>}<Link className="more" href={`/instruments/${fresh.slug}`}>{fresh.name} 둘러보기</Link></div></div></section>}
  </>;
}
