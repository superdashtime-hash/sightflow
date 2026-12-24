import { describe, expect, it } from 'vitest';
import { NoteGate, detectPitch, hzToMidi } from '../src/audio/pitch';
import { mastery, review, unlocked, weight, type Items } from '../src/engine/srs';
import { LESSONS } from '../src/music/lessons';
import { BOWED, BOXES, INSTRUMENTS, bowedFinger, instrumentOf, slideFor, spanOf, valvesFor } from '../src/music/instruments';
import { PRESETS, RHYTHM_PRESETS, findPreset, focusCfg, pathFor, personalize, presetsFor, todayCfg } from '../src/music/presets';
import { TYPE_NAME, makeQuestion, matches, positions, skillLabel, type DrillCfg, type DrillType } from '../src/music/questions';
import { CELLS, METER_IDS, beatStarts, genRhythm, judge, parseCell, ticksOf, type RhythmTag } from '../src/music/rhythm';
import { CLEFS, CLEF_BOTTOM, chordTones, dia, intervalQuality, keyAcc, keyName, keyTonic, midi, nameOf, nameOct, fromDia, parsePitch, FRET_SHIFT, TUNING, spellMidi } from '../src/music/theory';
import { DEFAULTS, merge, sanitize, streak, type State } from '../src/store';

const rngOf = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const names = (s: string, q: string) => chordTones(parsePitch(s), q).map(nameOf).join(' ');

describe('theory', () => {
  it('places clefs correctly', () => {
    expect(CLEFS.map((c) => nameOct(fromDia(CLEF_BOTTOM[c])))).toEqual(['E4', 'G2', 'F3', 'D3']);
    expect(midi(parsePitch('C4'))).toBe(60); expect(midi(parsePitch('Cb4'))).toBe(59); expect(midi(parsePitch('B#3'))).toBe(60);
  });
  it('spells key signatures and chords', () => {
    expect([0, 1, 2, 3, 4, 5, 6].filter((l) => keyAcc(-3, l) === -1).map((l) => 'CDEFGAB'[l]).join('')).toBe('EAB');
    expect([0, 1, 2, 3, 4, 5, 6].filter((l) => keyAcc(2, l) === 1).map((l) => 'CDEFGAB'[l]).join('')).toBe('CF');
    expect(keyName(-3)).toBe('E♭ major'); expect(keyName(6, true)).toBe('D♯ minor');
    for (let f = -7; f <= 7; f++) { const t = keyTonic(f); expect(keyAcc(f, t.l)).toBe(t.a); expect((((f * 7) % 12) + 12) % 12).toBe((midi({ ...t, o: 4 }) + 120) % 12); }
    expect(names('F#4', 'm7b5')).toBe('F♯ A C E'); expect(names('C4', 'maj7')).toBe('C E G B'); expect(names('Bb4', '7')).toBe('B♭ D F A♭');
  });
  it('names interval quality', () => {
    expect(intervalQuality(parsePitch('F4'), parsePitch('B4'))).toBe('Augmented 4th');
    expect(intervalQuality(parsePitch('E4'), parsePitch('G4'))).toBe('Minor 3rd');
    expect(intervalQuality(parsePitch('B3'), parsePitch('F4'))).toBe('Diminished 5th');
  });
});

describe('questions', () => {
  const base: DrillCfg = { types: ['notes'], clefs: ['treble', 'bass', 'alto', 'tenor'], range: 'all', key: 'any', shape: 'measure', doubles: true };
  it.each(Object.keys(TYPE_NAME) as DrillType[])('%s questions are always well formed', (type) => {
    const rng = rngOf(7);
    for (let i = 0; i < 400; i++) {
      const q = makeQuestion({ ...base, types: [type], grand: i % 5 === 0, adaptive: i % 3 === 0, instrument: i % 2 ? 'bass' : 'guitar', shape: i % 2 ? 'single' : 'measure' }, { items: {}, recent: [], rng });
      expect(skillLabel(q.skill)).not.toMatch(/undefined|NaN/); expect(q.explain + q.prompt).not.toMatch(/undefined|NaN/);
      const a = q.answer;
      if (a.kind === 'choice') { expect(a.correct).toBeGreaterThanOrEqual(0); expect(new Set(a.options).size).toBe(a.options.length); expect(a.options.length).toBeGreaterThan(2); expect(a.options.join()).not.toMatch(/undefined|\?/); }
      if (a.kind === 'seq') for (const s of a.steps) { const n = q.score!.measures[s.t.m].notes[s.t.n]; if (type !== 'tab') expect((s.t.staff ? n.bass : n.keys)?.some((k) => midi(k) === midi(s.p))).toBe(true); expect(s.hint).not.toMatch(/undefined/); }
      if (a.kind === 'circle') expect(a.pos).toBeLessThan(12);
    }
  });
  it('honours "treble + bass ledger lines in E flat"', () => {
    const rng = rngOf(3), seen = new Set<string>();
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion({ types: ['notes'], clefs: ['treble', 'bass'], range: 'ledger', key: -3, shape: 'single' }, { items: {}, recent: [], rng });
      if (q.answer.kind !== 'seq') throw new Error();
      const p = q.answer.steps[0].p, pos = dia(p) - CLEF_BOTTOM[q.clef!];
      seen.add(q.clef!); expect(pos <= -2 || pos >= 10).toBe(true); expect(p.a).toBe(keyAcc(-3, p.l));
    }
    expect(seen.size).toBe(2);
  });
  it('focus drills only ask the focused skills', () => {
    const cfg = focusCfg(['n:bass:14', 'k:-3', 's:sfz', 'r:s8s'])!, got = new Set<string>();
    for (let i = 0; i < 100; i++) got.add(makeQuestion(cfg, { items: {}, recent: [] }).skill);
    expect([...got].sort()).toEqual(['k:-3', 'n:bass:14', 's:sfz']);
    expect(focusCfg(['r:q'])).toBeNull();
  });
  it('judges by sound for instruments and by spelling for names', () => {
    const p = parsePitch('F#4');
    expect(matches(p, { midi: 54 }, false)).toBe(true); expect(matches(p, { midi: 54 }, true)).toBe(false);
    expect(matches(p, { l: 4, a: -1 }, false)).toBe(false); expect(matches(p, { l: 3, a: 1 }, true)).toBe(true);
  });
  it('has valid presets, paths and lessons', () => {
    expect(new Set(LESSONS.map((l) => l.id)).size).toBe(LESSONS.length);
    for (const i of INSTRUMENTS) { for (const id of pathFor(i)) expect(LESSONS.some((l) => l.id === id), id).toBe(true); for (const level of [0, 1, 2] as const) makeQuestion(todayCfg({ ...DEFAULTS, profile: { onboarded: true, instrument: i.id, level } }), { items: {}, recent: [] }); }
    for (const l of LESSONS) for (const c of l.cards) if (c.rhythm) expect(c.rhythm.cells.flatMap((x) => parseCell(x, 0)).reduce((s, n) => s + ticksOf(n), 0), `${l.id}: ${c.title}`).toBe(beatStarts(c.rhythm.meter).total);
    for (const l of LESSONS) if (l.practice?.href.startsWith('#/rhythm/')) expect(RHYTHM_PRESETS.some((r) => l.practice!.href.endsWith('/' + r.id))).toBe(true);
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const l of LESSONS) if (l.practice?.href.startsWith('#/play/')) expect(findPreset(l.practice.href.slice(7), DEFAULTS), l.practice.href).toBeTruthy();
  });
});

describe('rhythm', () => {
  it('cells last as long as they claim', () => { for (const c of CELLS) expect(parseCell(c.src, 0).reduce((s, n) => s + ticksOf(n), 0), c.id).toBe(c.beats * (c.kind === 'simple' ? 48 : 72)); });
  it('fills every bar exactly in every meter', () => {
    const sets: RhythmTag[][] = [[], ['rests'], ['eighths'], ['syncopation', 'sixteenths'], ['triplets', 'syncopation', 'dotted', 'rests']];
    for (const meter of METER_IDS) for (const tags of sets) for (let i = 0; i < 40; i++) {
      const p = genRhythm({ meter, tags, bpm: 90, bars: 2 }, () => 1);
      for (const m of p.measures) { expect(m.notes.reduce((s, n) => s + ticksOf(n), 0)).toBe(beatStarts(meter).total); expect(m.notes.some((n) => !n.rest)).toBe(true); }
      expect(p.onsets.length).toBe(p.measures.flatMap((m) => m.notes).length);
    }
  });
  it('judges taps', () => {
    const r = judge([0, 0.5, 1, 1.5], [0.02, 0.41, 1.12, 2.4]);
    expect(r.hits.map((h) => h.verdict)).toEqual(['on', 'early', 'late', 'missed']); expect(r.extras).toEqual([3]);
    expect(judge([0, 0.5], [0, 0.5]).score).toBe(100); expect(judge([0, 0.5], []).score).toBe(0);
  });
});

describe('spaced repetition', () => {
  it('spaces what is known and resurfaces what is missed', () => {
    const t = 1e12; let good = review(undefined, true, 1500, t), bad = review(undefined, false, 1500, t);
    for (let i = 1; i < 8; i++) { good = review(good, true, 1500, good.due); bad = review(bad, i % 3 === 0, 5000, t + i * 60000); }
    expect(good.box).toBe(6); expect(mastery(good)).toBeGreaterThan(0.8); expect(mastery(bad)).toBeLessThan(0.5);
    expect(weight(bad, good.last)).toBeGreaterThan(weight(good, good.last) * 4);
  });
  it('opens more material as it is mastered', () => {
    const pool = positions('treble', 'all'), id = (d: number) => `n:treble:${d}`, items: Items = {};
    expect(unlocked(pool, id, items, 6)).toHaveLength(6);
    for (const d of pool.slice(0, 6)) items[id(d)] = { n: 10, ok: 10, acc: 1, ms: 1500, box: 3, due: 0, last: 0 };
    expect(unlocked(pool, id, items, 6).length).toBeGreaterThan(8);
  });
});

describe('storage', () => {
  const day = { n: 5, ok: 4, ms: 9000, timed: 5, xp: 40 };
  it('round-trips, cleans and merges backups', () => {
    const a: State = { ...DEFAULTS, items: { 'n:treble:30': { n: 2, ok: 1, acc: 0.5, ms: 900, box: 1, due: 5, last: 10 } }, days: { '2026-01-02': day }, drills: [{ id: 'x', name: 'X', length: 10, kind: 'rhythm', cfg: { meter: '7/8', tags: ['triplets'], bpm: 90, bars: 2 } }] };
    expect(sanitize(JSON.parse(JSON.stringify(a)))).toEqual(a);
    expect(() => sanitize({ hello: 1 })).toThrow(/not a SightFlow/);
    const messy = sanitize({ v: 1, settings: { theme: 'neon', volume: 99 }, items: { a: { n: 'x' } }, days: { nope: day }, drills: [{ id: 'q', kind: 'read', cfg: { types: ['hack'] } }] });
    expect(messy.settings.theme).toBe('system'); expect(messy.settings.volume).toBe(1); expect(messy.items).toEqual({}); expect(messy.days).toEqual({}); expect(messy.drills).toEqual([]);
    const b: State = { ...a, items: { 'n:treble:30': { ...a.items['n:treble:30'], n: 9, last: 99 } }, days: { '2026-01-02': { ...day, n: 2 }, '2026-01-03': day } };
    const m = merge(a, b); expect(m.items['n:treble:30'].n).toBe(9); expect(m.days['2026-01-02'].n).toBe(5); expect(Object.keys(m.days)).toHaveLength(2); expect(m.drills).toHaveLength(1);
  });
  it('counts streaks, keeping yesterday\'s alive', () => {
    const now = new Date(2026, 2, 1, 9);
    expect(streak({ '2026-02-28': day, '2026-02-27': day }, now)).toBe(2); expect(streak({ '2026-03-01': day, '2026-02-28': day }, now)).toBe(2); expect(streak({ '2026-02-27': day }, now)).toBe(0);
  });
});

describe('microphone', () => {
  const wave = (hz: number, rate = 48000) => Float32Array.from({ length: 4096 }, (_, i) => 0.3 * Math.sin((2 * Math.PI * hz * i) / rate) + 0.2 * Math.sin((4 * Math.PI * hz * i) / rate) + 0.1 * Math.sin((6 * Math.PI * hz * i) / rate));
  it('finds pitches from bass E to flute range', () => { for (const m of [28, 40, 52, 60, 69, 76, 84, 90]) { const p = detectPitch(wave(440 * 2 ** ((m - 69) / 12)), 48000); expect(Math.round(hzToMidi(p!.hz)), `midi ${m}`).toBe(m); } });
  it('ignores silence and noise', () => { expect(detectPitch(new Float32Array(4096), 48000)).toBeNull(); const r = rngOf(5); expect(detectPitch(Float32Array.from({ length: 4096 }, () => r() - 0.5), 48000)).toBeNull(); });
  it('fires once per held note and again after a gap', () => {
    const g = new NoteGate(3), out: number[] = [];
    for (const m of [60, 60, 60, 60, 60, null, null, null, null, null, 60, 60, 60, 62, 62, 62]) { const n = g.push(m); if (n !== null) out.push(n); }
    expect(out).toEqual([60, 60, 62]);
  });
});

describe('instruments', () => {
  it('spells every chord diagram with that chord\'s own notes, root included', () => {
    for (const ins of Object.keys(BOXES) as (keyof typeof BOXES)[]) for (const [name, frets] of Object.entries(BOXES[ins])) {
      const tun = [...TUNING[ins]].reverse(), m = name.match(/^([A-G]b?)(.*)$/)!;
      const pcs = new Set([...frets].flatMap((ch, i) => (ch === 'x' ? [] : [(tun[i] + +ch) % 12]))), want = chordTones(parsePitch(m[1] + '4'), m[2] || 'maj').map((p) => midi(p) % 12);
      for (const pc of pcs) expect(want, `${ins} ${name}`).toContain(pc);
      expect(pcs.size, `${ins} ${name}`).toBeGreaterThanOrEqual(3); expect(pcs.has(want[0]) && pcs.has(want[1]), `${ins} ${name}`).toBe(true);
    }
  });
  it('matches valves and slide to the harmonic series', () => {
    const open = [60, 67, 72, 76, 79, 84], down: Record<string, number> = { 0: 0, 1: 2, 2: 1, 3: 3 };
    for (let m = 54; m <= 84; m++) { const v = valvesFor(fromMidi(m), 0)!, sum = v.split('').reduce((s, x) => s + down[x], 0); expect(open, `midi ${m}: ${v}`).toContain(m + sum); }
    for (let m = 40; m <= 65; m++) expect([46, 53, 58, 62, 65], `midi ${m}`).toContain(m + slideFor(fromMidi(m))! - 1);
    // Concert B flat is open on euphonium and tuba.
    expect(valvesFor(parsePitch('Bb2'), 14)).toBe('0'); expect(valvesFor(parsePitch('Bb1'), 26)).toBe('0');
  });
  it('fingers first position', () => {
    expect(bowedFinger('violin', dia(parsePitch('F4')))).toEqual({ string: 'D', finger: 2 }); expect(bowedFinger('viola', dia(parsePitch('C4')))).toEqual({ string: 'G', finger: 3 });
    expect(bowedFinger('cello', dia(parsePitch('F3')))).toEqual({ string: 'D', finger: 2 }); expect(bowedFinger('cello', dia(parsePitch('E2')))).toEqual({ string: 'C', finger: 3 });
    for (const b of Object.values(BOWED)) for (let i = 1; i < 4; i++) expect(midi(parsePitch(b.strings[i])) - midi(parsePitch(b.strings[i - 1]))).toBe(7);
  });
  it('gives every instrument playable drills', () => {
    for (const i of INSTRUMENTS) {
      const [lo, hi] = spanOf(i), rng = rngOf(5);
      expect(presetsFor(i).length, i.id).toBeGreaterThan(1); expect(pathFor(i).length, i.id).toBeGreaterThan(6);
      for (const p of presetsFor(i)) for (let k = 0; k < 40; k++) {
        const q = makeQuestion(p.cfg, { items: {}, recent: [], rng });
        if (p.id === 'my-range' && q.answer.kind === 'seq') for (const s of q.answer.steps) { expect(dia(s.p), i.id).toBeGreaterThanOrEqual(lo); expect(dia(s.p), i.id).toBeLessThanOrEqual(hi); }
      }
    }
  });
  it('points shared drills at the right instrument', () => {
    const valves = PRESETS.find((p) => p.id === 'valves')!.cfg, sax = instrumentOf('altosax');
    expect(personalize(valves, instrumentOf('tuba')).ins).toBe('tuba'); expect(personalize(valves, sax).ins).toBeUndefined();
    expect(personalize(PRESETS.find((p) => p.id === 'neck')!.cfg, instrumentOf('banjo')).instrument).toBe('banjo');
  });
  it('answers fretboard and concert pitch questions truthfully', () => {
    const rng = rngOf(11);
    for (let i = 0; i < 200; i++) {
      const q = makeQuestion({ ...cfgOf('fretboard'), instrument: (['guitar', 'bass', 'ukulele', 'mandolin', 'banjo'] as const)[i % 5] }, { items: {}, recent: [], rng });
      if (q.answer.kind !== 'fret') throw new Error();
      const f = q.answer.ins, want = q.answer.midi; expect(TUNING[f].some((o, s) => !(f === 'banjo' && s === 4) && want - o >= 0 && want - o <= 5)).toBe(true);
      expect(midi(q.score!.measures[0].notes[0].keys![0]) - want).toBe(FRET_SHIFT[f]);
      const c = makeQuestion(cfgOf('concert'), { items: {}, recent: [], rng });
      if (c.answer.kind !== 'choice' || c.sound.type !== 'notes') throw new Error();
      expect(midi(parsePitch(c.answer.options[c.answer.correct].replace('♯', '#').replace('♭', 'b') + '4')) % 12).toBe((c.sound.midis[0] + 120) % 12);
      expect(midi(c.score!.measures[0].notes[0].keys![0]) - c.sound.midis[0]).toBe(+c.skill.split(':')[1]);
    }
  });
  it('keeps version 1.0 saves working', () => {
    const old = JSON.parse(JSON.stringify({ ...DEFAULTS, profile: { onboarded: true, instrument: 'winds', level: 1 }, settings: { ...DEFAULTS.settings, transpose: 9 } })); delete old.best;
    expect(sanitize(old).profile.instrument).toBe('altosax');
    old.best = {}; expect(sanitize(old).profile.instrument).toBe('winds');
    for (const id of ['piano', 'guitar', 'voice', 'strings', 'drums', 'general']) expect(sanitize({ ...old, profile: { ...old.profile, instrument: id } }).profile.instrument).toBe(id);
  });
  it('plays named grooves exactly as written', () => {
    for (const p of RHYTHM_PRESETS) { const r = genRhythm(p.cfg, () => 1, rngOf(2)); expect(r.total, p.id).toBe(beatStarts(p.cfg.meter).total * p.cfg.bars); if (p.cfg.pattern) expect(r.cells[0].id).toBe(p.cfg.pattern[0]); else for (const c of r.cells) expect(CELLS.find((x) => x.id === c.id)!.tags, p.id).not.toContain('groove'); }
    const on = genRhythm(RHYTHM_PRESETS.find((p) => p.id === 'clave')!.cfg, () => 1).onsets.filter((o) => !o.rest).map((o) => o.tick / 24);
    expect(on).toEqual([0, 3, 6, 10, 12]);
  });
});
const cfgOf = (t: DrillType): DrillCfg => ({ types: [t], clefs: ['treble'], range: 'staff', key: 0, shape: 'single' });
const fromMidi = (m: number) => spellMidi(m);
