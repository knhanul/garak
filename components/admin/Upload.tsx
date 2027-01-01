'use client';
import { useState } from 'react';
type Row = { name: string; state: string; ok?: boolean };
/** 파일을 하나씩 올린다. 모두 올라간 뒤에만 반입을 시작해 반쪽 묶음이 들어가지 않게 한다. */
export function Upload() {
  const [files, setF] = useState<File[]>([]), [rows, set] = useState<Row[]>([]), [busy, setB] = useState(false), [done, setD] = useState('');
  const good = (n: string) => n === 'manifest.csv' || n === 'json.zip' || /^AUD-\d{4}-\d{6}\.(wav|json)$/.test(n);
  const go = async () => {
    setB(true); setD(''); const batch = Array.from(crypto.getRandomValues(new Uint8Array(8)), x => x.toString(16).padStart(2, '0')).join(''); let bad = 0; const out: Row[] = files.map(f => ({ name: f.name, state: '기다림' }));
    for (const [i, f] of files.entries()) { out[i] = { name: f.name, state: '올리는 중' }; set([...out]); const r = await fetch(`/api/admin/upload?batch=${batch}&name=${encodeURIComponent(f.name)}`, { method: 'PUT', body: f }).catch(() => null), m = r ? (await r.json().catch(() => null))?.message : '연결이 끊겼습니다'; out[i] = { name: f.name, ok: !!r?.ok, state: r?.ok ? '확인함' : m ?? '올리지 못했습니다' }; if (!r?.ok) bad++; set([...out]); }
    if (bad) setD(`${bad}개를 올리지 못해 반입을 시작하지 않았습니다.`); else { const r = await fetch(`/api/admin/upload?batch=${batch}`, { method: 'POST' }); setD(r.ok ? '반입 대기열에 넣었습니다. 결과는 상태 화면의 기록에 남습니다.' : '반입을 시작하지 못했습니다.'); if (r.ok) setF([]); } setB(false);
  };
  const wrong = files.filter(f => !good(f.name));
  return <div className="up"><label className="up-drop">파일 고르기<input type="file" multiple accept=".csv,.zip,.wav,.json" onChange={e => { setF([...(e.target.files ?? [])].sort((a, b) => Number(b.name === 'manifest.csv') - Number(a.name === 'manifest.csv'))); set([]); setD(''); }} /></label>{wrong.length > 0 && <p role="alert">이름을 알아볼 수 없는 파일이 있습니다: {wrong.map(f => f.name).join(', ')}</p>}
    {files.length > 0 && <button type="button" className="btn btn-main" disabled={busy || wrong.length > 0} onClick={() => void go()}>{busy ? '올리는 중' : `${files.length}개 올리고 반입하기`}</button>}{rows.length > 0 && <ul className="adm-rows">{rows.map(r => <li key={r.name}><b>{r.name}</b><span data-bad={r.ok === false ? '' : undefined}>{r.state}</span></li>)}</ul>}{done && <p className="say" role="status">{done}</p>}</div>;
}
