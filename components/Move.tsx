'use client';
import Link from 'next/link';
import { useState } from 'react';
import { library, useLibrary } from '@/lib/library.ts';
import { sizeOf } from '@/lib/merge.ts';
const say = (n: ReturnType<typeof sizeOf>) => [['좋아요', n.saves], ['목록', n.lists], ['메모', n.memos], ['감상 기록', n.history], ['관심 공연', n.shows]].filter(x => x[1]).map(x => `${x[0]} ${x[1]}개`).join(', ');
/** 브라우저에만 있는 기록은 주소가 바뀌면 따라가지 않는다. 로그인 동기화나 파일로 옮긴다. */
export function Move({ to, login }: { to: string; login: boolean }) {
  const { lib, ready, user } = useLibrary(), [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null), have = say(sizeOf(lib));
  const save = () => { const u = URL.createObjectURL(new Blob([library.file()], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = `nuni-gugak-${new Date().toISOString().slice(0, 10)}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 1000); setMsg({ ok: true, text: '파일을 내려받았어요. 새 주소나 다른 기기에서 이 화면을 열고 가져오세요.' }); };
  const read = async (f: File | undefined) => { if (!f) return; try { if (f.size > 8_000_000) throw new Error('파일이 너무 커요'); const r = say(library.read(await f.text()).added); setMsg({ ok: true, text: r ? `${r}를 합쳤어요. 원래 있던 기록은 그대로입니다.` : '이미 모두 있는 기록이에요.' }); } catch (e) { setMsg({ ok: false, text: e instanceof SyntaxError ? '읽을 수 없는 파일이에요' : (e as Error).message }); } };
  return <div className="wrap page prose-page"><h1>기록 옮기기</h1><p>{ready && (have ? `이 기기에 ${have}가 있어요.` : '이 기기에는 아직 옮길 기록이 없어요.')}{to && ' 새 주소에서는 이 기록이 저절로 보이지 않아, 아래 두 길 가운데 하나로 옮겨야 합니다.'}</p>
    {msg && <p className={msg.ok ? 'ok-bar' : 'fail'} role="status">{msg.text}</p>}
    <h2>로그인해서 옮기기</h2><p>{user ? '이미 계정에 저장하고 있어요. 새 주소나 다른 기기에서 같은 계정으로 로그인하면 그대로 보입니다.' : login ? '로그인하면 이 기기의 기록이 계정에 합쳐지고, 어디서든 같은 기록을 봅니다.' : '로그인을 준비하고 있어요. 지금은 파일로 옮겨 주세요.'}</p>{!user && login && <p><Link className="btn btn-dark" href="/login?next=/me/move">로그인</Link></p>}
    <h2>파일로 옮기기</h2><p>메모까지 모두 담긴 파일입니다. 다른 사람에게 보내지 마세요.</p><div className="empty-act"><button type="button" className="btn btn-main" disabled={!ready || !have} onClick={save}>기록 내려받기</button><label className="btn btn-line file-btn">기록 가져오기<input className="sr" type="file" accept="application/json,.json" disabled={!ready} onChange={e => { void read(e.target.files?.[0]); e.target.value = ''; }} /></label></div>
    {to && <p className="hint"><a href={`${to}/me/move`}>새 주소의 기록 옮기기 열기</a></p>}</div>;
}
