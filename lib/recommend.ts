/** 주 악기 70, 같은 표현의 다른 악기 20, 새로운 갈래 10. 모자라면 반복하지 않고 있는 만큼만 낸다. */
export function mix<T>(main: T[], related: T[], fresh: T[], id: (t: T) => string, n = 10): { item: T; from: 'main' | 'related' | 'fresh' }[] {
  const seen = new Set<string>(), take = (xs: T[], k: number, from: 'main' | 'related' | 'fresh') => { const r: { item: T; from: typeof from }[] = []; for (const x of xs) { if (r.length >= k) break; if (seen.has(id(x))) continue; seen.add(id(x)); r.push({ item: x, from }); } return r; };
  const m = take(main, Math.round(n * 0.7), 'main'), r = take(related, Math.round(n * 0.2), 'related'), f = take(fresh, n - Math.round(n * 0.7) - Math.round(n * 0.2), 'fresh'), out: typeof m = [];
  // 주 악기 서너 곡 뒤에 하나씩 끼워 넣는다.
  const side = [...r, ...f]; m.forEach((x, i) => { out.push(x); if (i % 3 === 1 && side.length) out.push(side.shift()!); }); return [...out, ...side];
}
