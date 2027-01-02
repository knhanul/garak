'use client';
import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useRef } from 'react';
import { clock } from '@/lib/format.ts';
import type { Repeat } from '@/lib/queue.ts';
import { tube, useTube } from '@/lib/tube.ts';
import { channelName } from '@/lib/video.ts';
import { FilmLink, Thumb } from './Film.tsx';
import { Icon } from './Icon.tsx';
import { AddButton, SaveButton } from './Save.tsx';
const SAY: Record<string, string> = { loading: '불러오는 중', ended: '목록을 끝까지 들었어요', allbad: '이 목록에는 지금 재생할 수 있는 영상이 없어요' }, AGAIN: Record<Repeat, [Repeat, string]> = { off: ['all', '반복 안 함'], all: ['one', '목록 반복'], one: ['off', '이 곡 반복'] };
/** 화면에 보이는 플레이어는 언제나 이것 하나다. 창 크기만 바뀌고 안의 영상은 끊기지 않는다. */
export function Tube() {
  const s = useTube(), path = usePathname(), dlg = useRef<HTMLDialogElement>(null), was = useRef(path), q = s.q, v = q?.items[q.at], full = s.view === 'full', on = !!q && s.view !== 'bar', box = useCallback((el: HTMLDivElement | null) => tube.attach(el), []);
  useEffect(() => { const d = dlg.current!; if (!on) { if (d.open) d.close(); return; } const modal = d.matches(':modal'); if (!d.open || modal !== full) { const y = scrollY; if (d.open) d.close(); if (full) d.showModal(); else d.show(); scrollTo(0, y); } }, [on, full]);
  useEffect(() => { if (was.current !== path) { was.current = path; tube.shrink(); } }, [path]);
  const many = !!q && q.items.length > 1, playing = s.status === 'playing', msg = s.why ?? SAY[s.status];
  return <><dialog ref={dlg} className="sheet tube" data-view={s.view} aria-label={v ? `${v.title} 재생` : '영상'} onCancel={e => { e.preventDefault(); if (full) tube.close(); }} onClick={e => { if (full && e.target === dlg.current) tube.shrink(); }}>
      <div className="tube-in"><div className="tube-top"><p>{s.listTitle ? <>{s.listTitle} <span className="num">{q!.at + 1}/{q!.items.length}</span></> : '이 화면에서 보기'}</p><button type="button" className="ico" onClick={() => full ? tube.shrink() : tube.grow()} aria-label={full ? '작게 보기' : '크게 보기'}><Icon name={full ? 'down' : 'up'} /></button><button type="button" className="ico" onClick={() => tube.close()} aria-label="닫기"><Icon name="close" /></button></div>
        <div className="tube-box" ref={box} />
        {v && <><div className="tube-now"><h2>{v.title}</h2><p>{channelName(v.channel)}</p>{full && v.note && <p className="tube-note">{v.note}</p>}</div>
          {msg && s.status !== 'playing' && <div className="tube-say" role={s.status === 'loading' ? undefined : 'status'} data-bad={['error', 'allbad', 'blocked'].includes(s.status) ? '' : undefined}><p>{msg}.{s.status === 'error' && many && ' 잠시 뒤 다음 영상으로 넘어갑니다.'}</p>{s.status === 'blocked' && <button type="button" className="btn btn-main" onClick={() => tube.play()}>이어 듣기</button>}{(s.status === 'error' || s.status === 'allbad') && <FilmLink id={v.videoId} className="btn btn-line">YouTube에서 열기</FilmLink>}{s.status === 'error' && many && <button type="button" className="btn btn-dark" onClick={() => tube.next()}>지금 건너뛰기</button>}{s.status === 'ended' && <button type="button" className="btn btn-main" onClick={() => tube.play()}>처음부터 다시</button>}</div>}
          <div className="tube-keys" role="group" aria-label="재생">{many && <button type="button" className="ico" aria-pressed={q!.shuffle} aria-label="무작위 순서" onClick={() => tube.shuffle(!q!.shuffle)}><Icon name="shuffle" /></button>}{many && <button type="button" className="ico" onClick={() => tube.prev()} aria-label="이전 영상"><Icon name="prev" /></button>}<button type="button" className="tube-go" onClick={() => tube.toggle()} aria-label={playing ? '멈추기' : '재생'}><Icon name={playing ? 'pause' : 'play'} size={26} /></button>{many && <button type="button" className="ico" onClick={() => tube.next()} aria-label="다음 영상"><Icon name="next" /></button>}<button type="button" className="ico tube-rep" data-on={q!.repeat} aria-label={`반복: ${AGAIN[q!.repeat][1]}`} onClick={() => tube.repeat(many ? AGAIN[q!.repeat][0] : q!.repeat === 'one' ? 'off' : 'one')}><Icon name="loop" />{q!.repeat === 'one' && <span className="num">1</span>}</button></div>
          {full && <><div className="tube-act"><FilmLink id={v.videoId} className="btn btn-line"><Icon name="out" />YouTube에서 보기</FilmLink><SaveButton kind="video" id={`v/${v.videoId}`} label={v.title} text /><AddButton items={[v]} text /></div>
            {many && <ol className="tube-list" aria-label="재생 순서">{q!.order.map((i, k) => { const x = q!.items[i], bad = q!.bad[x.videoId]; return <li key={`${i}-${x.videoId}`}><button type="button" aria-current={i === q!.at || undefined} disabled={!!bad} onClick={() => tube.jump(i)}><span className="num">{k + 1}</span><Thumb id={x.videoId} /><span><b>{x.title}</b><span>{bad ?? channelName(x.channel)}{!bad && x.duration ? <> <span className="num">{clock(x.duration)}</span></> : null}</span></span></button></li>; })}</ol>}
            <p className="hint">광고와 화면 끄고 듣기는 YouTube 앱과 계정 설정을 따릅니다. 이 창을 작게 하면 PC에서는 다른 화면을 보며 이어 듣고, 휴대폰에서는 멈춘 자리를 기억합니다.</p></>}</>}
      </div></dialog>
    {q && s.view === 'bar' && v && <section className="mini tube-bar" aria-label="멈춘 영상"><button type="button" className="mini-key" onClick={() => tube.play()} aria-label="이어 듣기"><Icon name="play" /></button><button type="button" className="mini-name" onClick={() => tube.play()}><b>{v.title}</b><span>{s.listTitle ? `${s.listTitle} 이어 듣기` : '이어 보기'}</span></button><button type="button" className="ico" onClick={() => tube.close()} aria-label="재생 닫기"><Icon name="close" /></button></section>}</>;
}
