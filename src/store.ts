import { useSyncExternalStore } from 'react';
import { review, type Items, type Stat } from './engine/srs';
import { INSTRUMENTS, windsFrom } from './music/instruments';
import { TYPE_NAME, type DrillCfg, type DrillType } from './music/questions';
import type { RhythmCfg } from './music/rhythm';

export type Mode = 'lesson' | 'sprint' | 'lives';
export type InputMode = 'names' | 'piano' | 'mic' | 'midi';
export interface Settings {
  theme: 'system' | 'light' | 'dark';
  sound: boolean; volume: number;
  input: InputMode; strictOctave: boolean;
  transpose: number; // written pitch minus sounding pitch, in semitones
  latency: number; // ms added to the device's reported audio latency
  midiId: string; goal: number;
}
export type CustomDrill = { id: string; name: string; length: number } & ({ kind: 'read'; cfg: DrillCfg } | { kind: 'rhythm'; cfg: RhythmCfg });
export interface Day { n: number; ok: number; ms: number; timed: number; xp: number }
export interface State {
  v: 1;
  profile: { onboarded: boolean; instrument: string; level: 0 | 1 | 2 };
  settings: Settings;
  items: Items;
  days: Record<string, Day>;
  lessons: Record<string, { best: number; done: number }>;
  drills: CustomDrill[];
  /** Best scores in timed games, keyed by game and drill. */
  best: Record<string, number>;
}
export const STORAGE_KEY = 'sightflow:v1';
export const DEFAULTS: State = {
  v: 1,
  profile: { onboarded: false, instrument: 'general', level: 0 },
  settings: { theme: 'system', sound: true, volume: 0.7, input: 'names', strictOctave: false, transpose: 0, latency: 0, midiId: 'all', goal: 100 },
  items: {}, days: {}, lessons: {}, drills: [], best: {},
};

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);
const num = (x: unknown, d: number, lo = -Infinity, hi = Infinity) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d);
const oneOf = <T,>(x: unknown, list: readonly T[], d: T) => (list.includes(x as T) ? (x as T) : d);
const TYPES = Object.keys(TYPE_NAME) as DrillType[];
const METERS = ['4/4', '3/4', '2/4', '5/4', '6/8', '9/8', '12/8', '7/8'] as const;
const TAGS = ['rests', 'eighths', 'dotted', 'sixteenths', 'syncopation', 'triplets'] as const;
const subset = <T,>(x: unknown, all: readonly T[]) => (Array.isArray(x) ? all.filter((a) => x.includes(a)) : []);

function cleanDrill(x: unknown): CustomDrill | null {
  if (!isObj(x) || !isObj(x.cfg) || typeof x.id !== 'string') return null;
  const c = x.cfg, head = { id: x.id.slice(0, 60), name: String(x.name ?? 'Drill').slice(0, 60), length: num(x.length, 10, 5, 50) };
  if (x.kind === 'rhythm') return { ...head, kind: 'rhythm', cfg: { meter: oneOf(c.meter, METERS, '4/4'), tags: subset(c.tags, TAGS), bpm: num(c.bpm, 80, 40, 200), bars: num(c.bars, 2, 1, 8) } };
  const types = subset(c.types, TYPES);
  if (!types.length) return null;
  return {
    ...head, kind: 'read', cfg: {
      types, clefs: subset(c.clefs, ['treble', 'bass', 'alto', 'tenor'] as const), grand: !!c.grand,
      range: oneOf(c.range, ['landmarks', 'staff', 'ledger', 'all'] as const, 'staff'),
      key: c.key === 'any' ? 'any' : Math.round(num(c.key, 0, -7, 7)),
      shape: oneOf(c.shape, ['single', 'measure'] as const, 'single'), doubles: !!c.doubles, ins: INSTRUMENTS.some((i) => i.id === c.ins) ? (c.ins as string) : undefined,
      instrument: oneOf(c.instrument, ['guitar', 'bass', 'ukulele', 'mandolin', 'banjo'] as const, 'guitar'), adaptive: !!c.adaptive,
    },
  };
}
/** Turn anything (old saves, hand-edited files) into a valid State; throws if it is not a SightFlow save at all. */
export function sanitize(raw: unknown): State {
  if (!isObj(raw) || raw.v !== 1 || !isObj(raw.settings) || !isObj(raw.items)) throw new Error('This is not a SightFlow backup file.');
  const p = isObj(raw.profile) ? raw.profile : {}, s = raw.settings, d = DEFAULTS.settings;
  const items: Items = {};
  for (const [k, v] of Object.entries(raw.items)) if (isObj(v) && k.length < 60) {
    const n = num(v.n, 0, 0);
    if (n) items[k] = { n, ok: num(v.ok, 0, 0, n), acc: num(v.acc, 0, 0, 1), ms: num(v.ms, 0, 0), box: Math.round(num(v.box, 0, 0, 6)), due: num(v.due, 0, 0), last: num(v.last, 0, 0) };
  }
  const days: State['days'] = {};
  for (const [k, v] of Object.entries(isObj(raw.days) ? raw.days : {})) if (/^\d{4}-\d\d-\d\d$/.test(k) && isObj(v)) {
    const n = num(v.n, 0, 0);
    days[k] = { n, ok: num(v.ok, 0, 0, n), ms: num(v.ms, 0, 0), timed: num(v.timed, 0, 0), xp: num(v.xp, 0, 0) };
  }
  const lessons: State['lessons'] = {};
  for (const [k, v] of Object.entries(isObj(raw.lessons) ? raw.lessons : {})) if (isObj(v)) lessons[k] = { best: num(v.best, 0, 0, 5), done: num(v.done, 0, 0) };
  const best: State['best'] = {};
  for (const [k, v] of Object.entries(isObj(raw.best) ? raw.best : {})) if (k.length < 90) best[k] = num(v, 0, 0);
  // `best` first appeared together with the full instrument list, so its absence marks an older save.
  const saved = p.instrument === 'winds' && !isObj(raw.best) ? windsFrom(num(s.transpose, 0)) : p.instrument;
  return {
    v: 1,
    profile: { onboarded: !!p.onboarded, instrument: oneOf(saved, INSTRUMENTS.map((i) => i.id), 'general'), level: oneOf(p.level, [0, 1, 2] as const, 0) },
    settings: {
      theme: oneOf(s.theme, ['system', 'light', 'dark'] as const, d.theme), sound: typeof s.sound === 'boolean' ? s.sound : d.sound, volume: num(s.volume, d.volume, 0, 1),
      input: oneOf(s.input, ['names', 'piano', 'mic', 'midi'] as const, d.input), strictOctave: !!s.strictOctave, transpose: Math.round(num(s.transpose, 0, -24, 24)),
      latency: num(s.latency, 0, -200, 300), midiId: typeof s.midiId === 'string' ? s.midiId : 'all', goal: num(s.goal, d.goal, 20, 1000),
    },
    items, days, lessons, drills: (Array.isArray(raw.drills) ? raw.drills : []).map(cleanDrill).filter((x): x is CustomDrill => !!x), best,
  };
}
/** Combine two devices: the most recently practiced copy of each item wins; busier copy of each day wins. */
export function merge(a: State, b: State): State {
  const items = { ...a.items }, days = { ...a.days }, lessons = { ...a.lessons };
  for (const [k, v] of Object.entries(b.items)) if (!items[k] || v.last > items[k].last) items[k] = v;
  for (const [k, v] of Object.entries(b.days)) if (!days[k] || v.n > days[k].n) days[k] = v;
  for (const [k, v] of Object.entries(b.lessons)) lessons[k] = { best: Math.max(v.best, lessons[k]?.best ?? 0), done: Math.max(v.done, lessons[k]?.done ?? 0) };
  const best = { ...a.best };
  for (const [k, v] of Object.entries(b.best)) best[k] = Math.max(v, best[k] ?? 0);
  const have = new Set(a.drills.map((d) => d.id));
  return { ...a, profile: a.profile.onboarded ? a.profile : b.profile, items, days, lessons, best, drills: [...a.drills, ...b.drills.filter((d) => !have.has(d.id))] };
}

function load(): State {
  try { const s = localStorage.getItem(STORAGE_KEY); if (s) return sanitize(JSON.parse(s)); } catch { /* corrupt or blocked storage: start fresh */ }
  return DEFAULTS;
}
let state = load();
const subs = new Set<() => void>();
export const getState = () => state;
export let storageOk = true;
export function setState(fn: (s: State) => State) {
  state = fn(state);
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); storageOk = true; } catch { storageOk = false; }
  subs.forEach((f) => f());
}
if (typeof window !== 'undefined') window.addEventListener('storage', (e) => { if (e.key === STORAGE_KEY) { state = load(); subs.forEach((f) => f()); } });
export function useStore<T>(sel: (s: State) => T): T {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => sel(state));
}
export const saveBest = (key: string, score: number) => { const was = state.best[key] ?? 0; if (score > was) setState((s) => ({ ...s, best: { ...s.best, [key]: score } })); return was; };
export const updateSettings = (p: Partial<Settings>) => setState((s) => ({ ...s, settings: { ...s.settings, ...p } }));

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function streak(days: State['days'], now = new Date()): number {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12);
  if (!days[dayKey(d)]?.n) d.setDate(d.getDate() - 1); // today is still open
  let n = 0;
  while (days[dayKey(d)]?.n) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
export function record(skills: string[], ok: boolean, ms: number | null, xp: number) {
  setState((s) => {
    const items = { ...s.items }, k = dayKey(), day = s.days[k] ?? { n: 0, ok: 0, ms: 0, timed: 0, xp: 0 };
    for (const id of skills) items[id] = review(items[id] as Stat | undefined, ok, ms);
    const t = ms !== null ? Math.min(ms, 20000) : 0;
    return { ...s, items, days: { ...s.days, [k]: { n: day.n + 1, ok: day.ok + (ok ? 1 : 0), ms: day.ms + t, timed: day.timed + (ms !== null ? 1 : 0), xp: day.xp + xp } } };
  });
}
export const addXp = (xp: number) => setState((s) => {
  const k = dayKey(), day = s.days[k] ?? { n: 0, ok: 0, ms: 0, timed: 0, xp: 0 };
  return { ...s, days: { ...s.days, [k]: { ...day, xp: day.xp + xp } } };
});
