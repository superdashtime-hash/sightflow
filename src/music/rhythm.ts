import type { Dur, SMeasure, SNote } from './score';

/** Ticks: quarter = 48, so sixteenths (12) and triplet eighths (16) are both whole. */
export const Q = 48;
const BASE: Record<Dur, number> = { w: 192, h: 96, q: 48, '8': 24, '16': 12 };
export const ticksOf = (n: Pick<SNote, 'dur' | 'dots' | 'trip'>) => (BASE[n.dur] * (n.dots ? 1.5 : 1) * (n.trip ? 2 : 3)) / 3;

export type RhythmTag = 'rests' | 'eighths' | 'dotted' | 'sixteenths' | 'syncopation' | 'triplets' | 'groove';
export const RHYTHM_TAGS: { id: RhythmTag; name: string }[] = [
  { id: 'eighths', name: 'Eighth notes' }, { id: 'rests', name: 'Rests' }, { id: 'dotted', name: 'Dotted rhythms' },
  { id: 'sixteenths', name: '16th notes' }, { id: 'syncopation', name: 'Syncopation' }, { id: 'triplets', name: 'Triplets' },
];
export interface Cell { id: string; name: string; src: string; tags: RhythmTag[]; kind: 'simple' | 'compound'; beats: number; count: string }

const c = (kind: Cell['kind'], id: string, name: string, src: string, count: string, beats: number, ...tags: RhythmTag[]): Cell =>
  ({ kind, id, name, src, count, beats, tags });
/** Rhythm vocabulary. src tokens: duration, "." dotted, "r" rest, "t" triplet. */
export const CELLS: Cell[] = [
  c('simple', 'q', 'Quarter note', 'q', '1', 1),
  c('simple', 'h', 'Half note', 'h', '1 (2)', 2),
  c('simple', 'dh', 'Dotted half', 'h.', '1 (2 3)', 3),
  c('simple', 'w', 'Whole note', 'w', '1 (2 3 4)', 4),
  c('simple', '88', 'Two eighths', '8 8', '1 &', 1, 'eighths'),
  c('simple', 'qr', 'Quarter rest', 'qr', '(1)', 1, 'rests'),
  c('simple', 'hr', 'Half rest', 'hr', '(1 2)', 2, 'rests'),
  c('simple', 'r8', 'Offbeat eighth', '8r 8', '(1) &', 1, 'rests', 'eighths'),
  c('simple', 'dq8', 'Dotted quarter + eighth', 'q. 8', '1 (2) &', 2, 'dotted', 'eighths'),
  c('simple', '16s', 'Four sixteenths', '16 16 16 16', '1 e & a', 1, 'sixteenths'),
  c('simple', '8ss', 'Eighth + two sixteenths', '8 16 16', '1 & a', 1, 'sixteenths'),
  c('simple', 'ss8', 'Two sixteenths + eighth', '16 16 8', '1 e &', 1, 'sixteenths'),
  c('simple', 'd8s', 'Dotted eighth + sixteenth', '8. 16', '1 a', 1, 'sixteenths', 'dotted'),
  c('simple', '8q8', 'Eighth-quarter-eighth', '8 q 8', '1 & (2) &', 2, 'syncopation', 'eighths'),
  c('simple', '8dq', 'Eighth + dotted quarter', '8 q.', '1 & (2)', 2, 'syncopation', 'eighths'),
  c('simple', 's8s', 'Sixteenth-eighth-sixteenth', '16 8 16', '1 e a', 1, 'syncopation', 'sixteenths'),
  c('simple', 'sd8', 'Sixteenth + dotted eighth', '16 8.', '1 e', 1, 'syncopation', 'sixteenths'),
  c('simple', 'trip', 'Eighth-note triplet', '8t 8t 8t', '1 trip let', 1, 'triplets'),
  c('simple', 'qtrip', 'Quarter-note triplet', 'qt qt qt', '3 across 2 beats', 2, 'triplets', 'syncopation'),
  c('simple', 'swing', 'Swung eighths', 'qt 8t', '1 (trip) let', 1, 'triplets'),
  c('simple', 'tripr', 'Rest + two triplet eighths', '8rt 8t 8t', '(1) trip let', 1, 'triplets', 'rests'),
  // Whole-bar grooves appear only in the drills that name them.
  c('simple', 'tres', 'Tresillo (3 + 3 + 2)', 'q. q. q', '1 (2) & (3) 4', 4, 'groove'),
  c('simple', 'clave2', 'Clave, two side', 'qr q q qr', '(1) 2 3 (4)', 4, 'groove'),
  c('simple', 'bossa2', 'Bossa, second bar', 'qr q. q.', '(1) 2 (3) &', 4, 'groove'),
  c('simple', 'charl', 'Charleston', 'q. 8 hr', '1 (2) & (3 4)', 4, 'groove'),
  c('simple', 'back', 'Backbeat', 'qr q qr q', '(1) 2 (3) 4', 4, 'groove'),
  c('simple', 'haba', 'Habanera', '8. 16 8 8', '1 a 2 &', 2, 'groove'),
  c('simple', 'cinq', 'Cinquillo', '8 16 8 16 8', '1 & a (2) e &', 2, 'groove'),
  c('compound', 'bell', '12/8 bell', 'q q 8 q q q 8', 'the West African standard pattern', 4, 'groove'),
  c('compound', 'cdq', 'Dotted quarter', 'q.', '1', 1),
  c('compound', 'cdh', 'Dotted half', 'h.', '1 (2)', 2),
  c('compound', 'c888', 'Three eighths', '8 8 8', '1 la li', 1, 'eighths'),
  c('compound', 'cq8', 'Quarter + eighth', 'q 8', '1 (la) li', 1, 'eighths'),
  c('compound', 'cr', 'Dotted quarter rest', 'q.r', '(1)', 1, 'rests'),
  c('compound', 'cr88', 'Rest + two eighths', '8r 8 8', '(1) la li', 1, 'rests', 'eighths'),
  c('compound', 'csic', 'Siciliana', '8. 16 8', '1 .. li', 1, 'dotted', 'sixteenths'),
  c('compound', 'c8ss8', 'Eighth, two sixteenths, eighth', '8 16 16 8', '1 la & li', 1, 'sixteenths'),
  c('compound', 'c16', 'Six sixteenths', '16 16 16 16 16 16', '1 & la & li &', 1, 'sixteenths'),
  c('compound', 'c8q', 'Eighth + quarter', '8 q', '1 la (li)', 1, 'syncopation', 'eighths'),
];
export const cellById = (id: string) => CELLS.find((x) => x.id === id);

export type Meter = '4/4' | '3/4' | '2/4' | '5/4' | '6/8' | '9/8' | '12/8' | '7/8';
export const METERS: Record<Meter, { groups: ('s' | 'c')[]; feel: string }> = {
  '4/4': { groups: ['s', 's', 's', 's'], feel: 'four quarter-note beats' },
  '3/4': { groups: ['s', 's', 's'], feel: 'three quarter-note beats, a waltz' },
  '2/4': { groups: ['s', 's'], feel: 'two quarter-note beats, a march' },
  '5/4': { groups: ['s', 's', 's', 's', 's'], feel: 'five beats, usually grouped 3 + 2' },
  '6/8': { groups: ['c', 'c'], feel: 'two big beats of three eighths each' },
  '9/8': { groups: ['c', 'c', 'c'], feel: 'three big beats of three eighths each' },
  '12/8': { groups: ['c', 'c', 'c', 'c'], feel: 'four big beats of three eighths each' },
  '7/8': { groups: ['s', 's', 'c'], feel: 'seven eighths grouped 2 + 2 + 3' },
};
export const METER_IDS = Object.keys(METERS) as Meter[];
/** Beat start ticks. In x/8 meters a simple group is two eighths (one quarter). */
export function beatStarts(meter: Meter) {
  let t = 0;
  const beats = METERS[meter].groups.map((g) => { const b = { t, len: g === 's' ? Q : 72 }; t += b.len; return b; });
  return { beats, total: t };
}

export function parseCell(src: string, beam: number): SNote[] {
  return src.split(' ').map((tok) => {
    const m = /^(16|8|q|h|w)(\.?)(r?)(t?)$/.exec(tok)!;
    return { dur: m[1] as Dur, dots: m[2] ? 1 : 0, rest: !!m[3], trip: !!m[4], beam };
  });
}

export interface RhythmCfg { meter: Meter; tags: RhythmTag[]; bpm: number; bars: number; pattern?: string[] /* fixed cells, cycled */ }
export interface Onset { tick: number; cell: number; m: number; n: number; rest: boolean; ticks: number }
export interface RhythmPattern { cfg: RhythmCfg; measures: SMeasure[]; cells: { id: string; tick: number; len: number }[]; onsets: Onset[]; total: number }

export function allowedCells(cfg: Pick<RhythmCfg, 'meter' | 'tags'>): Cell[] {
  const kinds = new Set(METERS[cfg.meter].groups.map((g) => (g === 's' ? 'simple' : 'compound')));
  return CELLS.filter((x) => kinds.has(x.kind) && x.tags.every((t) => cfg.tags.includes(t) || (t === 'eighths' && cfg.tags.length > 0 && !cfg.tags.every((y) => y === 'rests'))));
}

export function genRhythm(cfg: RhythmCfg, weight: (cellId: string) => number, rng: () => number = Math.random): RhythmPattern {
  const groups = METERS[cfg.meter].groups;
  const allowed = allowedCells(cfg);
  const barTotal = beatStarts(cfg.meter).total;
  // Prefer cells that show the most of what the player asked for.
  const focus = (x: Cell) => (x.tags.length ? 1 + 2 * x.tags.filter((t) => cfg.tags.includes(t)).length ** 2 : 0.8);
  const measures: SMeasure[] = [], cells: RhythmPattern['cells'] = [], onsets: Onset[] = [];
  for (let m = 0; m < cfg.bars; m++) {
    const notes: SNote[] = [];
    let i = 0, tick = m * barTotal, sounded = false;
    while (i < groups.length) {
      if (cfg.pattern) {
        const cell = cellById(cfg.pattern[cells.length % cfg.pattern.length])!;
        put(cell);
        continue;
      }
      const g = groups[i];
      let run = 1;
      while (i + run < groups.length && groups[i + run] === g) run++;
      const opts = allowed.filter((x) => {
        if (x.kind !== (g === 's' ? 'simple' : 'compound') || x.beats > run) return false;
        if (cfg.meter === '4/4' && x.beats === 2 && i % 2) return false; // keep beat 3 visible
        if (x.beats === 3 && i !== 0) return false;
        if (/r$/.test(x.src) && (!sounded && i + x.beats >= groups.length)) return false; // no silent bars
        if (x.id === 'qtrip' && cfg.meter === '7/8') return false;
        return true;
      });
      const w = opts.map((x) => focus(x) * weight(x.id) * (x.beats > 2 ? 0.35 : 1) * (/^\S*r$/.test(x.src) ? 0.3 : 1)); // whole-beat rests are seasoning, not the meal
      let r = rng() * w.reduce((a, b) => a + b, 0), k = 0;
      while (k < opts.length - 1 && (r -= w[k]) > 0) k++;
      put(opts[k]);
    }
    function put(cell: Cell) {
      const ci = cells.length, start = tick;
      for (const n of parseCell(cell.src, i)) {
        const ticks = ticksOf(n);
        onsets.push({ tick, cell: ci, m, n: notes.length, rest: !!n.rest, ticks });
        if (!n.rest) sounded = true;
        notes.push(n);
        tick += ticks;
      }
      cells.push({ id: cell.id, tick: start, len: tick - start });
      i += cell.beats;
    }
    measures.push({ notes, final: m === cfg.bars - 1 });
  }
  return { cfg, measures, cells, onsets, total: barTotal * cfg.bars };
}

// ---- Timing judgement --------------------------------------------------
export type Verdict = 'on' | 'early' | 'late' | 'missed';
export interface TapResult { hits: { onset: number; verdict: Verdict; delta: number | null }[]; extras: number[]; score: number; meanAbs: number | null; bias: number | null }

/** Match taps (seconds from bar 1) to expected onsets, nearest pairs first. */
export function judge(expected: number[], taps: number[], tolerance = 0.055): TapResult {
  const pairs: { e: number; t: number; d: number }[] = [];
  expected.forEach((x, e) => {
    const gapBefore = e ? x - expected[e - 1] : Infinity, gapAfter = e < expected.length - 1 ? expected[e + 1] - x : Infinity;
    taps.forEach((tap, t) => {
      const d = tap - x;
      const win = Math.min(0.2, (d < 0 ? gapBefore : gapAfter) * 0.6);
      if (Math.abs(d) <= win) pairs.push({ e, t, d });
    });
  });
  pairs.sort((a, b) => Math.abs(a.d) - Math.abs(b.d));
  const hit = new Map<number, number>(), used = new Set<number>();
  for (const p of pairs) if (!hit.has(p.e) && !used.has(p.t)) { hit.set(p.e, p.d); used.add(p.t); }
  const hits = expected.map((_, e) => {
    const d = hit.get(e);
    if (d === undefined) return { onset: e, verdict: 'missed' as Verdict, delta: null };
    return { onset: e, verdict: (Math.abs(d) <= tolerance ? 'on' : d < 0 ? 'early' : 'late') as Verdict, delta: d };
  });
  const extras = taps.map((_, i) => i).filter((i) => !used.has(i));
  const pts = hits.reduce((s, h) => s + (h.verdict === 'on' ? 1 : h.verdict === 'missed' ? 0 : 0.5), 0);
  const ds = hits.filter((h) => h.delta !== null).map((h) => h.delta!);
  return {
    hits, extras,
    score: Math.max(0, Math.round((100 * (pts - extras.length * 0.5)) / Math.max(1, expected.length))),
    meanAbs: ds.length ? ds.reduce((s, d) => s + Math.abs(d), 0) / ds.length : null,
    bias: ds.length ? ds.reduce((s, d) => s + d, 0) / ds.length : null,
  };
}
