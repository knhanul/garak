import { cookies } from 'next/headers';
import { getInstruments } from './data.ts';
import { COOKIE, readTaste } from './taste.ts';
/** 이용자가 고른 악기와 관심사. 고르지 않았으면 null 이고, 어떤 악기도 대신 세우지 않는다. */
export async function taste() {
  const [all, c] = await Promise.all([getInstruments(), cookies()]), t = readTaste(c.get(COOKIE)?.value, { inst: c.get('garak_inst')?.value, listen: c.get('garak_listen')?.value });
  t.interests = t.interests.filter(s => all.some(i => i.slug === s)); const inst = all.find(i => i.slug === t.main) ?? null; if (!inst) t.main = null; return { all, listenOnly: t.listenOnly, inst, likes: t };
}
