/** 한국 시간으로 날짜와 예약 시각을 다룬다. 서머타임이 없어 9시간만 더하면 된다. */
export const DAY = 86_400_000, KST9 = 9 * 3_600_000;
export const kday = (d: Date = new Date()) => new Date(d.getTime() + KST9).toISOString().slice(0, 10);
export const kstAt = (day: string, time = '00:00') => new Date(`${day}T${time}:00+09:00`);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
export type When = { every: number } | { at: string; dow?: number };
/** 다음 실행 시각. dow 는 일요일이 0이다. */
export function nextRun(w: When, from: Date): Date {
  if ('every' in w) return new Date(from.getTime() + w.every);
  for (let n = 0; ; n++) { const day = addDays(kday(from), n), t = kstAt(day, w.at); if (t > from && (w.dow === undefined || new Date(`${day}T00:00:00Z`).getUTCDay() === w.dow)) return t; }
}
