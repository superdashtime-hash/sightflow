export interface Stat { n: number; ok: number; acc: number; ms: number; box: number; due: number; last: number }
export type Items = Record<string, Stat>;

const MIN = 60_000, DAY = 86_400_000;
const GAPS = [0, 2 * MIN, 15 * MIN, DAY, 3 * DAY, 7 * DAY, 21 * DAY];

/** Leitner boxes plus running accuracy and speed. Slow-but-right answers do not leave the short boxes. */
export function review(s: Stat | undefined, ok: boolean, ms: number | null, now = Date.now()): Stat {
  const p = s ?? { n: 0, ok: 0, acc: 0.4, ms: 0, box: 0, due: 0, last: 0 };
  let box = p.box;
  if (!ok) box = Math.max(0, box - 2);
  else if (ms !== null && ms > 9000) box = Math.max(1, Math.min(box, 2));
  // Repeats before the item is due are cramming: hold the box rather than promote it.
  else if (now >= p.due || box < 2) box = Math.min(GAPS.length - 1, box + 1);
  return {
    n: p.n + 1, ok: p.ok + (ok ? 1 : 0),
    acc: p.acc * 0.72 + (ok ? 0.28 : 0),
    ms: ms === null ? p.ms : p.ms ? Math.round(p.ms * 0.7 + Math.min(ms, 15000) * 0.3) : Math.round(Math.min(ms, 15000)),
    box, due: now + GAPS[box], last: now,
  };
}
/** 0..1. Needs accuracy, a handful of repetitions and reasonable speed. */
export function mastery(s: Stat | undefined): number {
  if (!s || !s.n) return 0;
  const speed = !s.ms ? 1 : Math.max(0.6, Math.min(1, 1 - (s.ms - 2500) / 14000));
  return Math.max(0, Math.min(1, s.acc * Math.min(1, 0.4 + s.n / 8) * speed));
}
export function weight(s: Stat | undefined, now = Date.now()): number {
  if (!s) return 1.2;
  return 0.12 + (1 - mastery(s)) * 1.8 + (now >= s.due ? 0.8 : 0) + (s.box === 0 ? 1.2 : 0);
}
export function pick<T>(list: T[], idOf: (x: T) => string, items: Items, recent: string[], rng: () => number = Math.random, now = Date.now()): T {
  const ban = new Set(recent.slice(-Math.min(3, Math.floor(list.length / 2))));
  const pool = list.filter((x) => !ban.has(idOf(x)));
  const src = pool.length ? pool : list;
  const w = src.map((x) => weight(items[idOf(x)], now));
  let r = rng() * w.reduce((a, b) => a + b, 0), i = 0;
  while (i < src.length - 1 && (r -= w[i]) > 0) i++;
  return src[i];
}
/** Adaptive difficulty: open the ordered pool a little at a time as the open part is learned. */
export function unlocked<T>(ordered: T[], idOf: (x: T) => string, items: Items, start: number): T[] {
  let n = Math.min(ordered.length, start), sum = 0;
  for (let i = 0; i < n; i++) sum += mastery(items[idOf(ordered[i])]);
  while (n < ordered.length && sum / n >= 0.5) {
    for (let k = 0; k < 2 && n < ordered.length; k++, n++) sum += mastery(items[idOf(ordered[n])]);
  }
  return ordered.slice(0, n);
}
