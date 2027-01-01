import { cookies } from 'next/headers';
import { getInstruments } from './data.ts';
/** 이용자가 고른 악기와 감상 중심 여부. 고르지 않았으면 null 이고, 어떤 악기도 대신 세우지 않는다. */
export async function taste() {
  const [all, c] = await Promise.all([getInstruments(), cookies()]), listenOnly = c.get('garak_listen')?.value === '1';
  return { all, listenOnly, inst: listenOnly ? null : all.find(i => i.slug === c.get('garak_inst')?.value) ?? null };
}
