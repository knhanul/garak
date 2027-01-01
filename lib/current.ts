import { cookies } from 'next/headers';
import { getInstruments } from './data.ts';
/** 고른 악기가 없으면 해금을 '오늘의 악기'로 보여 준다. 고른 것처럼 표시하지 않는다. */
export async function currentInstrument() {
  const all = await getInstruments(), c = (await cookies()).get('garak_inst')?.value, mine = all.find(i => i.slug === c);
  return { all, chosen: !!mine, inst: mine ?? all.find(i => i.slug === 'haegeum') ?? all[0] };
}
