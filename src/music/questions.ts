import { pick, unlocked, type Items } from '../engine/srs';
import type { Fretted } from './instruments';
import { CADENCES, SCALES, SOLFEGE, TRANSPOSERS, frettedOf, makeMore, tabClef } from './questions-more';
import { DRUMS, ROADMAPS, RUDIMENTS, SYMBOLS, TERMS } from './symbols';
import { METERS, METER_IDS, cellById, genRhythm, type Meter } from './rhythm';
import type { Score, SNote, Target } from './score';
import {
  CLEF_BOTTOM, CLEF_NAME, FRET_SHIFT, LANDMARKS, NASHVILLE, P, QUALITIES, STRING_NAMES, TUNING,
  chordSym, chordTones, degreeRoot, dia, fromDia, intervalQuality, keyAcc, keyCount, keyName, midi, midiName, mod, parsePitch, nameOf, nameOct,
  nearestLandmark, posOf, positionHint, spellMidi, type Clef, type Pitch,
} from './theory';

export type DrillType = 'notes' | 'landmarks' | 'place' | 'intervals' | 'quality' | 'accidentals' | 'keys' | 'chords' | 'symbols7' | 'nashville'
  | 'tab' | 'drums' | 'meter' | 'values' | 'dynamics' | 'articulation' | 'navigation' | 'roadmap'
  | 'fretboard' | 'chordbox' | 'valves' | 'slide' | 'bowed' | 'scales' | 'inversions' | 'roman' | 'cadence' | 'enharm' | 'concert' | 'solfege'
  | 'ear' | 'earchord' | 'melody' | 'ornaments' | 'bowing' | 'tempo' | 'terms' | 'rudiments';
export const TYPE_NAME: Record<DrillType, string> = {
  notes: 'Note reading', landmarks: 'Landmark notes', place: 'Place the note', intervals: 'Intervals by shape', quality: 'Interval quality',
  accidentals: 'Accidentals', keys: 'Key signatures', chords: 'Chords on the staff', symbols7: 'Chord symbols & slash chords', nashville: 'Nashville numbers',
  tab: 'TAB', drums: 'Drum notation', meter: 'Time signatures', values: 'Note & rest values',
  dynamics: 'Dynamics', articulation: 'Articulations', navigation: 'Navigation signs', roadmap: 'Roadmaps',
  fretboard: 'Find it on the neck', chordbox: 'Chord diagrams', valves: 'Brass valves', slide: 'Trombone slide', bowed: 'String and finger', scales: 'Scales and modes',
  inversions: 'Inversions', roman: 'Roman numerals', cadence: 'Cadences', enharm: 'Enharmonic notes', concert: 'Concert pitch', solfege: 'Solfege',
  ear: 'Intervals by ear', earchord: 'Chords by ear', melody: 'Match the melody', ornaments: 'Ornaments', bowing: 'Bowing and plucking', tempo: 'Tempo words', terms: 'Italian terms', rudiments: 'Snare rudiments',
};
export type NoteRange = 'landmarks' | 'staff' | 'ledger' | 'all';
export interface DrillCfg {
  types: DrillType[];
  clefs: Clef[];
  grand?: boolean;
  range: NoteRange;
  key: number | 'any';
  shape: 'single' | 'measure';
  doubles?: boolean; // include double sharps / flats
  instrument?: Fretted; // for TAB and fretboard drills
  ins?: string; // instrument id, for fingering drills
  span?: [number, number]; // diatonic limits, so notes stay playable
  meters?: Meter[];
  /** Keep the item pool small and grow it as the player improves. */
  adaptive?: boolean;
  /** Restrict to these skill ids where the drill type covers them. */
  focus?: string[];
}

export interface Step { p: Pitch; t: Target; skills: string[]; hint: string }
export type Answer =
  | { kind: 'seq'; steps: Step[] }
  | { kind: 'set'; pitches: Pitch[] }
  | { kind: 'choice'; options: string[]; correct: number; scores?: Score[] }
  | { kind: 'fret'; ins: Fretted; midi: number }
  | { kind: 'valves'; combo: string }
  | { kind: 'circle'; pos: number; minor: boolean }
  | { kind: 'place'; clef: Clef; p: Pitch };
export type Sound = { type: 'notes'; midis: number[]; chord?: boolean } | { type: 'chords'; chords: number[][] } | { type: 'drum'; id: string } | { type: 'none' };
export interface Question {
  type: DrillType;
  skill: string;
  prompt: string;
  score: Score | null;
  big?: string; // large typeset text such as a chord symbol
  sub?: string;
  visual?: { kind: 'box'; frets: string };
  listen?: boolean; // heard, not read: plays by itself and shows `reveal` afterwards
  reveal?: Score;
  answer: Answer;
  explain: string;
  sound: Sound;
  accidentals: boolean; // whether answers may need the accidental row
  clef?: Clef;
}
export interface Ctx { items: Items; recent: string[]; rng?: () => number }

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

export function positions(clef: Clef, range: NoteRange, span?: [number, number]): number[] {
  const all = everyPosition(clef, range), fit = span && all.filter((d) => d >= span[0] && d <= span[1]);
  return fit && fit.length >= 3 ? fit : all;
}
function everyPosition(clef: Clef, range: NoteRange): number[] {
  const b = CLEF_BOTTOM[clef];
  if (range === 'landmarks') return LANDMARKS[clef].map((x) => x.d);
  const out: number[] = [];
  for (let p = -6; p <= 14; p++) {
    const ledger = p < -1 || p > 9;
    if (range === 'all' || (range === 'ledger') === ledger) out.push(b + p);
  }
  // Learning order: landmarks first, then their neighbors, staff before ledger lines.
  const cost = (d: number) => {
    const p = d - b, far = Math.max(0, -1 - p, p - 9);
    return Math.abs(nearestLandmark(clef, d).d - d) * 2 + far * 2.5;
  };
  return out.sort((x, y) => cost(x) - cost(y));
}
export const noteSkill = (clef: Clef, d: number) => `n:${clef}:${d}`;

export function makeQuestion(cfg: DrillCfg, ctx: Ctx): Question {
  const rng = ctx.rng ?? Math.random;
  const any = <T,>(a: readonly T[]) => a[Math.floor(rng() * a.length)];
  const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  const choice = (correct: string, wrong: string[], sort?: (a: string, b: string) => number): Answer => {
    const ds = shuffle([...new Set(wrong)].filter((w) => w !== correct)).slice(0, 3);
    const options = sort ? [correct, ...ds].sort(sort) : shuffle([correct, ...ds]);
    return { kind: 'choice', options, correct: options.indexOf(correct) };
  };
  const narrow = <T,>(list: T[], id: (x: T) => string) => { const f = cfg.focus && list.filter((x) => cfg.focus!.includes(id(x))); return f?.length ? f : null; };
  const open = <T,>(list: T[], id: (x: T) => string, start: number) => {
    const pool = narrow(list, id) ?? (cfg.adaptive ? unlocked(list, id, ctx.items, start) : list);
    return pick(pool, id, ctx.items, ctx.recent, rng);
  };
  const clefs = cfg.clefs.length ? cfg.clefs : (['treble'] as Clef[]);
  const type = any(cfg.types);
  const clef = cfg.grand ? any(['treble', 'bass'] as const) : any(clefs);
  const KEYS_BY_EASE = [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7];
  const drawKey = () => (cfg.key === 'any' ? (cfg.adaptive ? any(KEYS_BY_EASE.slice(0, 7)) : any(KEYS_BY_EASE)) : cfg.key);

  switch (type) {
    case 'notes': case 'accidentals': {
      const key = drawKey();
      const acc = type === 'accidentals';
      const draw = (c: Clef, near?: number) => {
        let pool = positions(c, cfg.range, cfg.span);
        pool = narrow(pool, (d) => noteSkill(c, d)) ?? (cfg.adaptive ? unlocked(pool, (d) => noteSkill(c, d), ctx.items, 6) : pool);
        // Within a measure, favor singable motion so players practice contour, not random dots.
        if (near !== undefined) { const close = pool.filter((d) => d !== near && Math.abs(d - near) <= 5); if (close.length) pool = close; }
        const d = pick(pool, (x) => noteSkill(c, x), ctx.items, used, rng);
        used.push(noteSkill(c, d));
        const p = fromDia(d); p.a = keyAcc(key, p.l);
        return p;
      };
      const used = [...ctx.recent];
      const measure = cfg.shape === 'measure' || acc;
      const notes: SNote[] = [], steps: Step[] = [];
      const push = (p: Pitch, c: Clef, n: number, bassStaff: boolean) => {
        const inKey = keyAcc(key, p.l) === p.a;
        const extra = p.a && inKey ? ` The key signature makes every ${'CDEFGAB'[p.l]} ${p.a > 0 ? 'sharp' : 'flat'}.` : '';
        steps.push({ p, t: { m: 0, n, staff: bassStaff ? 'bass' : undefined }, skills: [noteSkill(c, dia(p)), ...(p.a || !inKey ? [`a:${p.a}`] : [])], hint: positionHint(c, p) + extra });
      };
      if (cfg.grand && measure) {
        let t: number | undefined, b: number | undefined;
        for (let n = 0; n < 2; n++) {
          const lo = draw('bass', b), hi = draw('treble', t);
          b = dia(lo); t = dia(hi);
          notes.push({ keys: [hi], bass: [lo], dur: 'h' });
          push(lo, 'bass', n, true); push(hi, 'treble', n, false);
        }
      } else {
        const n = measure ? 4 : 1;
        let near: number | undefined;
        const state = new Map<number, number>();
        for (let i = 0; i < n; i++) {
          // Accidentals drill: sometimes repeat an altered note to test that it carries through the bar.
          const carry = acc && i === 3 && steps.length && rng() < 0.6 ? steps.find((s) => s.p.a !== keyAcc(key, s.p.l)) : undefined;
          let p: Pitch;
          if (carry) p = { ...carry.p };
          else {
            p = draw(clef, near);
            if (acc && rng() < 0.6) {
              const opts = (cfg.doubles ? [-2, -1, 0, 1, 2] : [-1, 0, 1]).filter((a) => a !== keyAcc(key, p.l));
              p.a = any(opts);
            } else if (acc) p.a = state.get(dia(p)) ?? p.a;
          }
          state.set(dia(p), p.a);
          near = dia(p);
          const onBass = !!cfg.grand && clef === 'bass';
          notes.push({ ...(onBass ? { bass: [p] } : { keys: [p] }), dur: measure ? 'q' : 'w' });
          push(p, clef, i, onBass);
          if (carry) steps[i].hint = `An accidental lasts until the barline, so this one is still ${nameOf(p)}.`;
        }
      }
      return {
        type, skill: steps[0].skills[0], clef, accidentals: key !== 0 || acc,
        prompt: measure ? 'Name each note, left to right' : 'Which note is this?',
        score: { clef: cfg.grand ? 'grand' : clef, key, measures: [{ notes }], description: `${cfg.grand ? 'Grand staff' : CLEF_NAME[clef] + ' clef'}, ${keyName(key)}, ${steps.length} note${steps.length > 1 ? 's' : ''}` },
        answer: { kind: 'seq', steps }, explain: '', sound: { type: 'none' },
      };
    }
    case 'landmarks': {
      const lm = open(LANDMARKS[clef], (x) => noteSkill(clef, x.d), 3);
      // Half the time read outward from the landmark by interval.
      const off = rng() < 0.55 ? any([-4, -2, -2, -1, 1, 2, 2, 4]) : 0;
      const p = fromDia(lm.d + off), a = fromDia(lm.d);
      const n = Math.abs(off);
      const word = ['', 'step', 'skip', '', '5th'][n];
      return {
        type, clef, skill: noteSkill(clef, dia(p)), accidentals: false,
        prompt: off ? `The first note is ${lm.name}. What is the second?` : 'Name this landmark note',
        score: { clef, measures: [{ notes: off ? [{ keys: [a], dur: 'h', color: 'var(--mute)' }, { keys: [p], dur: 'h' }] : [{ keys: [p], dur: 'w' }] }] },
        answer: { kind: 'seq', steps: [{ p, t: { m: 0, n: off ? 1 : 0 }, skills: off ? [noteSkill(clef, dia(p)), `i:${n + 1}`] : [noteSkill(clef, dia(p))], hint: off ? `It is a ${word} ${off > 0 ? 'up' : 'down'} from ${lm.name}: ${nameOf(a)} to ${nameOf(p)}.` : `This is ${lm.name}, one of the anchors for ${CLEF_NAME[clef].toLowerCase()} clef.` }] },
        explain: '', sound: { type: 'none' },
      };
    }
    case 'place': {
      const pool = positions(clef, cfg.range === 'ledger' ? 'ledger' : cfg.range === 'landmarks' ? 'landmarks' : cfg.range, cfg.span);
      const d = open(pool, (x) => noteSkill(clef, x), 6);
      const p = fromDia(d);
      return {
        type, clef, skill: noteSkill(clef, d), accidentals: false, big: nameOct(p),
        prompt: 'Tap where this note goes (C4 is middle C)', score: null, answer: { kind: 'place', clef, p },
        explain: positionHint(clef, p), sound: { type: 'notes', midis: [midi(p)] },
      };
    }
    case 'intervals': case 'quality': {
      const order = [2, 3, 5, 4, 8, 6, 7];
      const size = open(order, (x) => `i:${x}`, 3);
      const b = CLEF_BOTTOM[clef];
      const lowD = b - 2 + Math.floor(rng() * (13 - size));
      const lo = fromDia(lowD), hi = fromDia(lowD + size - 1);
      if (type === 'quality') { const key = any([0, 1, -1, 2, -2]); lo.a = keyAcc(key, lo.l); hi.a = keyAcc(key, hi.l); }
      const up = rng() < 0.7, harmonic = rng() < 0.35;
      const words: Record<number, string> = { 2: '2nd (step)', 3: '3rd (skip)', 4: '4th', 5: '5th', 6: '6th', 7: '7th', 8: 'Octave' };
      const shape = size === 8 ? 'An octave always goes from a line to a space or a space to a line, eight letters apart.'
        : size % 2 ? `Odd intervals match: line to line or space to space. A ${words[size].split(' ')[0]} lands on the ${{ 3: 'very next', 5: 'second', 7: 'third' }[size as 3]} line or space of the same kind.`
          : `Even intervals switch: line to space or space to line. Count both ends: ${size} letter names.`;
      const correct = type === 'quality' ? intervalQuality(lo, hi) : words[size];
      const wrong = type === 'quality'
        ? [2, 3, 4, 5, 6, 7].flatMap((n) => ([4, 5].includes(n) ? ['Perfect', 'Augmented'] : ['Major', 'Minor']).map((q) => `${q} ${words[n].split(' ')[0]}`)).filter((w) => Math.abs(+w.split(' ')[1][0] - size) <= 1)
        : order.filter((n) => Math.abs(n - size) <= 3).map((n) => words[n]);
      return {
        type, clef, skill: type === 'quality' ? `iq:${correct}` : `i:${size}`, accidentals: false,
        prompt: type === 'quality' ? 'Name the interval and its quality' : 'How far apart are these notes?',
        score: { clef, measures: [{ notes: harmonic ? [{ keys: [lo, hi], dur: 'w' }] : (up ? [lo, hi] : [hi, lo]).map((p) => ({ keys: [p], dur: 'h' as const })) }] },
        answer: choice(correct, wrong, type === 'quality' ? undefined : (x, y) => (x === 'Octave' ? 8 : parseInt(x)) - (y === 'Octave' ? 8 : parseInt(y))),
        explain: type === 'quality' ? `${nameOf(lo)} to ${nameOf(hi)} spans ${midi(hi) - midi(lo)} semitones: a ${correct.toLowerCase()}.` : shape,
        sound: { type: 'notes', midis: harmonic || up ? [midi(lo), midi(hi)] : [midi(hi), midi(lo)], chord: harmonic },
      };
    }
    case 'keys': {
      const f = cfg.key !== 'any' && cfg.key !== 0 && cfg.types.length > 1 ? cfg.key : open(KEYS_BY_EASE, (x) => `k:${x}`, 5);
      const minor = rng() < 0.25;
      const score: Score = { clef, key: f, measures: [{ notes: [] }] };
      const explain = f > 0 ? `Last sharp up a half step gives the major key: ${keyName(f)}.${minor ? ` Its relative minor is a 3rd lower: ${keyName(f, true)}.` : ''}`
        : f < 0 ? `${f === -1 ? 'One flat is F major, the one to memorize.' : `The second-to-last flat names the major key: ${keyName(f)}.`}${minor ? ` Its relative minor is ${keyName(f, true)}.` : ''}`
          : `No sharps or flats: C major or A minor.`;
      const t = degreeRoot(f, minor ? 6 : 1, 4);
      const sound: Sound = { type: 'notes', midis: [0, 1, 2].map((i) => midi(fromKey(f, dia(t) + i * 2))), chord: true };
      const base = { type, clef, skill: `k:${f}`, accidentals: false, explain, sound };
      const r = rng();
      if (r < 0.45) return { ...base, prompt: `Which ${minor ? 'minor' : 'major'} key has this signature? Tap it on the circle`, score, answer: { kind: 'circle', pos: mod(f, 12), minor } };
      if (r < 0.8) {
        const near = KEYS_BY_EASE.filter((k) => k !== f && (Math.abs(k - f) <= 3 || k === -f));
        return { ...base, prompt: `Which ${minor ? 'minor' : 'major'} key is this?`, score, answer: choice(keyName(f, minor), near.map((k) => keyName(k, minor))) };
      }
      return { ...base, prompt: 'How many sharps or flats?', big: keyName(f, minor), score: null, answer: choice(cap(keyCount(f)), [f - 1, f + 1, -f, f + 2, f - 2].filter((k) => Math.abs(k) <= 7).map((k) => cap(keyCount(k)))) };
    }
    case 'chords': case 'symbols7': {
      const q = open(Object.keys(QUALITIES), (x) => `c:${x}`, 3);
      const roots = [[0, 0], [1, 0], [2, -1], [2, 0], [3, 0], [4, 0], [5, -1], [5, 0], [6, -1], [6, 0], [3, 1]];
      let root: Pitch, tones: Pitch[];
      do { const [l, a] = any(roots); root = P(l, a, 4); tones = chordTones(root, q); } while (tones.some((t) => Math.abs(t.a) > 1));
      const formula = `${chordSym(root, q)} is a ${QUALITIES[q].name}: ${tones.map(nameOf).join(' ')}.`;
      if (type === 'chords') {
        const c: Clef = clef;
        let low = dia(root); const b = CLEF_BOTTOM[c]; let shift = 0;
        while (low + shift * 7 > b + 4) shift--;
        while (low + shift * 7 < b - 2) shift++;
        const ps = tones.map((t) => ({ ...t, o: t.o + shift }));
        const base = { type, clef: c, skill: `c:${q}`, score: { clef: c, measures: [{ notes: [{ keys: ps, dur: 'w' as const }] }] }, explain: formula, sound: { type: 'notes' as const, midis: ps.map(midi), chord: true } };
        if (rng() < 0.3) return { ...base, prompt: 'Play or tap every note in this chord', accidentals: true, answer: { kind: 'set', pitches: ps } };
        const others = Object.keys(QUALITIES).filter((x) => x !== q && Math.abs(QUALITIES[x].tones.length - tones.length) <= (q === '6' ? 1 : 0));
        return { ...base, accidentals: false, prompt: 'Which chord is this?', answer: choice(chordSym(root, q), others.map((x) => chordSym(root, x))) };
      }
      // Lead sheet: a chord symbol above a melody line.
      const r = rng();
      const melody = (ps: Pitch[], chord: string): Score => ({ clef: 'treble', time: '4/4', measures: [{ notes: [ps[ps.length - 1], ps[1], ps[0], ps[1]].map((p, i) => ({ keys: [p], dur: 'q' as const, chord: i === 0 ? chord : undefined })) }] });
      if (r < 0.35) {
        const tri = chordTones(root, 'maj'), min = chordTones(root, 'm'), isM = q.startsWith('m') && q !== 'maj' && q !== 'maj7';
        const t = isM ? min : tri, bass = any([t[1], t[2]]), sym = `${chordSym(root, isM ? 'm' : 'maj')}/${nameOf(bass)}`;
        const low = { ...bass, o: 3 };
        if (rng() < 0.5) return { type, clef: 'treble', skill: 'c:slash', accidentals: true, prompt: 'Which note goes in the bass?', score: melody(t, sym), answer: { kind: 'set', pitches: [low] }, explain: `The letter after the slash is the lowest note: ${nameOf(bass)}.`, sound: { type: 'notes', midis: [midi(low), ...t.map(midi)], chord: true } };
        const text = (over: string, b: string) => `${over} chord, ${b} in the bass`;
        const up = chordSym(root, isM ? 'm' : 'maj'), rn = nameOf(root), bn = nameOf(bass);
        return { type, clef: 'treble', skill: 'c:slash', accidentals: false, prompt: 'What does this symbol tell you to play?', score: melody(t, sym), answer: choice(text(up, bn), [text(bn, rn), text(up, rn), `${up} or ${bn}, your choice`]), explain: `Read a slash chord as "chord over bass": ${up} with ${bn} at the bottom.`, sound: { type: 'notes', midis: [midi(low), ...t.map(midi)], chord: true } };
      }
      const base = { type, clef: 'treble' as Clef, skill: `c:${q}`, score: melody(tones, chordSym(root, q)), explain: formula, sound: { type: 'notes' as const, midis: tones.map(midi), chord: true } };
      if (r < 0.7) return { ...base, accidentals: true, prompt: `Tap every note of ${chordSym(root, q)}`, answer: { kind: 'set', pitches: tones } };
      const spell = (x: string) => chordTones(root, x).map(nameOf).join(' ');
      return { ...base, accidentals: false, prompt: `Which notes make up ${chordSym(root, q)}?`, answer: choice(spell(q), Object.keys(QUALITIES).filter((x) => QUALITIES[x].tones.length === tones.length).map(spell)) };
    }
    case 'nashville': {
      const deg = open([1, 5, 4, 6, 2, 3, 7], (d) => `nv:${d}`, 4);
      const f = cfg.key === 'any' ? any([0, 1, 2, 3, 4, -1, -2, -3]) : cfg.key;
      const info = NASHVILLE[deg - 1];
      const sym = (d: number) => chordSym(degreeRoot(f, d), NASHVILLE[d - 1].q);
      const hi = degreeRoot(f, deg), root = dia(hi) > 32 ? { ...hi, o: hi.o - 1 } : hi, ts = chordTones(root, info.q);
      const notes: SNote[] = [ts[2], ts[1], ts[0], ts[1]].map((p) => ({ keys: [p], dur: 'q' }));
      const others = [1, 2, 3, 4, 5, 6, 7].filter((d) => d !== deg);
      const toNum = rng() < 0.5;
      notes[0].chord = toNum ? sym(deg) : info.n;
      return {
        type, clef: 'treble', skill: `nv:${deg}`, accidentals: false,
        prompt: toNum ? `Key of ${keyName(f)}. Which Nashville number is ${sym(deg)}?` : `Key of ${keyName(f)}. Which chord is the ${info.n}?`,
        score: { clef: 'treble', key: f, time: '4/4', measures: [{ notes }] },
        answer: toNum ? choice(info.n, others.map((d) => NASHVILLE[d - 1].n)) : choice(sym(deg), others.map(sym)),
        explain: `Count up the ${keyName(f)} scale: note ${deg} is ${nameOf(root)}, and the chord built there is ${QUALITIES[info.q].name.replace(' triad', '')}.`,
        sound: { type: 'notes', midis: ts.map(midi), chord: true },
      };
    }
    case 'tab': {
      const ins = frettedOf(cfg), tun = TUNING[ins];
      const all: { s: number; f: number }[] = [];
      // The banjo's short fifth string is played open.
      for (let f = 0; f <= 7; f++) for (let s = tun.length; s >= 1; s--) if (!(ins === 'banjo' && s === 5 && f)) all.push({ s, f });
      const natural = (x: { s: number; f: number }) => spellMidi(tun[x.s - 1] + x.f).a === 0;
      const list = [...all.filter((x) => x.f <= 3 && natural(x)), ...all.filter((x) => x.f <= 3 && !natural(x)), ...all.filter((x) => x.f > 3)];
      const id = (x: { s: number; f: number }) => `t:${ins}:${x.s}:${x.f}`;
      const tabHint = (x: { s: number; f: number }, p: Pitch) => `The number is the fret, the line is the string: ${STRING_NAMES[ins][x.s - 1]} string, ${x.f ? `fret ${x.f}` : 'open'} = ${nameOf(p)}.`;
      const clefT = tabClef(ins), staff: Clef = ins === 'bass' ? 'bass' : 'treble';
      if (rng() < 0.35) {
        const x = open(list, id, 8), m = tun[x.s - 1] + x.f, p = spellMidi(m);
        const written = { ...p, o: p.o + FRET_SHIFT[ins] / 12 }; // guitar, bass and banjo sound an octave below written
        const label = (y: { s: number; f: number }) => `${cap(STRING_NAMES[ins][y.s - 1])} string, ${y.f ? `fret ${y.f}` : 'open'}`;
        return {
          type, clef: staff, skill: id(x), accidentals: false, prompt: `Where do you play this on ${ins}?`,
          score: { clef: staff, measures: [{ notes: [{ keys: [written], dur: 'w' }] }] },
          answer: choice(label(x), all.filter((y) => y.f <= 5 && tun[y.s - 1] + y.f !== m && Math.abs(y.s - x.s) <= 1).map(label)),
          explain: `${nameOf(p)} is on the ${STRING_NAMES[ins][x.s - 1]} string, ${x.f ? `fret ${x.f}` : 'open'}. ${FRET_SHIFT[ins] ? `${cap(ins)} sounds an octave lower than written.` : ''}`,
          sound: { type: 'notes', midis: [m] },
        };
      }
      const n = cfg.shape === 'measure' ? 4 : 1, used = [...ctx.recent], steps: Step[] = [], notes: SNote[] = [];
      const pool = narrow(list, id) ?? (cfg.adaptive ? unlocked(list, id, ctx.items, 8) : list);
      const rhythm: SNote[][] = [[{ dur: 'q' }, { dur: 'q' }, { dur: 'q' }, { dur: 'q' }], [{ dur: '8', beam: 0 }, { dur: '8', beam: 0 }, { dur: 'q' }, { dur: 'h' }], [{ dur: 'q', dots: 1 }, { dur: '8' }, { dur: 'q' }, { dur: 'q' }]];
      const rh = any(rhythm);
      for (let i = 0; i < n; i++) {
        const x = pick(pool, id, ctx.items, used, rng); used.push(id(x));
        const p = spellMidi(tun[x.s - 1] + x.f);
        notes.push({ ...(n === 1 ? { dur: 'q' as const } : rh[i]), tab: [x] });
        steps.push({ p, t: { m: 0, n: i }, skills: [id(x)], hint: tabHint(x, p) });
      }
      return { type, skill: steps[0].skills[0], accidentals: true, prompt: n > 1 ? 'Name each TAB note, left to right' : 'Which note does this TAB play?', score: { clef: clefT, time: n > 1 ? '4/4' : undefined, measures: [{ notes }] }, answer: { kind: 'seq', steps }, explain: '', sound: { type: 'none' } };
    }
    case 'drums': {
      const x = open(DRUMS, (d) => `d:${d.id}`, 4);
      const K = 'f/4', SN = 'c/5', H = 'g/5/x2', hi = 'var(--accent)';
      let notes: SNote[];
      if (rng() < 0.5) notes = [{ drum: [x.key], dur: 'q' }];
      else {
        const groove = [[K, H], [H], [SN, H], [H], [K, H], [H], [SN, H], [H]];
        notes = groove.map((d, i) => ({ drum: d, dur: '8', beam: Math.floor(i / 2) }));
        notes[6] = { drum: [x.key], dur: '8', beam: 3, color: hi };
        notes[7] = { drum: [x.key], dur: '8', beam: 3, color: hi };
      }
      return {
        type, skill: `d:${x.id}`, accidentals: false, prompt: notes.length > 1 ? 'What do the highlighted notes play?' : 'Which part of the kit is this?',
        score: { clef: 'percussion', time: notes.length > 1 ? '4/4' : undefined, measures: [{ notes }] },
        answer: choice(x.name, DRUMS.map((d) => d.name)), explain: `${x.name}: ${x.tip}.`, sound: { type: 'drum', id: x.id },
      };
    }
    case 'meter': {
      const order = (cfg.meters ?? (['4/4', '3/4', '6/8', '2/4', '5/4', '12/8', '7/8', '9/8'] as Meter[]));
      const m = open(order, (x) => `m:${x}`, 3);
      const pat = genRhythm({ meter: m, tags: ['eighths', 'dotted'], bpm: 90, bars: 1 }, () => 1, rng);
      // 3/4 and 6/8 fill the same space; beaming decides, so make sure it is visible.
      if (m === '6/8' && !pat.cells.some((c) => c.id === 'c888')) return makeQuestion({ ...cfg, types: ['meter'], meters: ['6/8'] }, ctx);
      if (m === '3/4' && pat.cells.length === 1) return makeQuestion({ ...cfg, types: ['meter'], meters: ['3/4'] }, ctx);
      const notes = pat.measures[0].notes;
      const pool = METER_IDS.filter((x) => x !== m);
      return {
        type, skill: `m:${m}`, accidentals: false, prompt: 'Which time signature fits this measure?',
        score: { clef: 'rhythm', measures: [{ notes }] }, answer: choice(m, pool),
        explain: `${m} has ${METERS[m].feel}. Look at how the notes are beamed to see the beats.`, sound: { type: 'none' },
      };
    }
    case 'values': {
      const V: { id: string; n: SNote; name: string; beats: string }[] = [
        { id: 'q', n: { dur: 'q' }, name: 'Quarter note', beats: '1' }, { id: 'h', n: { dur: 'h' }, name: 'Half note', beats: '2' },
        { id: 'w', n: { dur: 'w' }, name: 'Whole note', beats: '4' }, { id: '8', n: { dur: '8' }, name: 'Eighth note', beats: '½' },
        { id: 'qr', n: { dur: 'q', rest: true }, name: 'Quarter rest', beats: '1' }, { id: 'hr', n: { dur: 'h', rest: true }, name: 'Half rest', beats: '2' },
        { id: 'wr', n: { dur: 'w', rest: true }, name: 'Whole rest', beats: '4' }, { id: '8r', n: { dur: '8', rest: true }, name: 'Eighth rest', beats: '½' },
        { id: 'hd', n: { dur: 'h', dots: 1 }, name: 'Dotted half note', beats: '3' }, { id: 'qd', n: { dur: 'q', dots: 1 }, name: 'Dotted quarter note', beats: '1½' },
        { id: '16', n: { dur: '16' }, name: '16th note', beats: '¼' }, { id: '16r', n: { dur: '16', rest: true }, name: '16th rest', beats: '¼' },
        { id: '8d', n: { dur: '8', dots: 1 }, name: 'Dotted eighth note', beats: '¾' },
      ];
      const v = open(V, (x) => `v:${x.id}`, 5), asBeats = rng() < 0.55;
      return {
        type, skill: `v:${v.id}`, accidentals: false, prompt: asBeats ? 'How many quarter-note beats does this last?' : 'What is this called?',
        score: { clef: 'rhythm', measures: [{ notes: [v.n] }] },
        answer: asBeats ? choice(v.beats, ['¼', '½', '¾', '1', '1½', '2', '3', '4']) : choice(v.name, V.filter((x) => !!x.n.rest === !!v.n.rest || x.n.dur === v.n.dur).map((x) => x.name)),
        explain: `${v.name}: ${v.beats} beat${['1', '¼', '½', '¾'].includes(v.beats) ? '' : 's'} when the quarter note is the beat.${v.n.dots ? ' The dot adds half the original value.' : ''}${v.id === 'hr' || v.id === 'wr' ? ' The half rest sits on its line like a hat; the whole rest hangs below.' : ''}`,
        sound: { type: 'none' },
      };
    }
    case 'ornaments': case 'bowing': case 'dynamics': case 'articulation': case 'navigation': {
      const list = SYMBOLS.filter((s) => s.group === type);
      const s = open(list, (x) => `s:${x.id}`, 4), byName = rng() < 0.4;
      // Reading "D.S. al Coda" off the page would give the name away, so navigation always asks for meaning.
      const name = byName && type !== 'navigation';
      return {
        type, skill: `s:${s.id}`, accidentals: false, prompt: name ? 'What is this marking called?' : type === 'navigation' ? 'What does this sign tell you to do?' : 'What does this marking mean?', score: s.score,
        answer: name ? choice(s.name, list.map((x) => x.name)) : choice(cap(s.meaning), list.map((x) => cap(x.meaning))),
        explain: `${s.name}: ${s.meaning}.`, sound: { type: 'none' },
      };
    }
    case 'roadmap': {
      const r = open(ROADMAPS, (x) => `rm:${x.id}`, 3);
      return { type, skill: `rm:${r.id}`, accidentals: false, prompt: 'In what order do you play the measures?', score: r.score, answer: choice(r.order, r.wrong), explain: r.why, sound: { type: 'none' } };
    }
    default: return makeMore(type, { cfg, ctx, clef, rng, any, shuffle, choice, open, key: drawKey });
  }
}
function fromKey(f: number, d: number): Pitch { const p = fromDia(d); p.a = keyAcc(f, p.l); return p; }

/** Does a played pitch answer the expected one? Instruments are judged by sound, names by spelling. */
export function matches(want: Pitch, got: { midi: number } | { l: number; a: number }, strictOctave: boolean): boolean {
  if ('midi' in got) return strictOctave ? got.midi === midi(want) : mod(got.midi, 12) === mod(midi(want), 12);
  return got.l === want.l && got.a === want.a;
}

export function skillLabel(id: string): string {
  const [k, a, b, c] = id.split(':');
  switch (k) {
    case 'n': return `${nameOct(fromDia(+b))} in ${CLEF_NAME[a as Clef]?.toLowerCase()} clef${Math.abs(posOf(a as Clef, fromDia(+b)) - 4) > 5 ? ' (ledger)' : ''}`;
    case 'a': return { '-2': 'Double flats', '-1': 'Flats', '0': 'Naturals', '1': 'Sharps', '2': 'Double sharps' }[a] ?? 'Accidentals';
    case 'i': return ['', 'Unison', '2nds (steps)', '3rds (skips)', '4ths', '5ths', '6ths', '7ths', 'Octaves'][+a];
    case 'iq': return a;
    case 'k': return `${keyName(+a)} signature`;
    case 'c': return a === 'slash' ? 'Slash chords' : cap(QUALITIES[a]?.name ?? a);
    case 'nv': return `Nashville ${NASHVILLE[+a - 1]?.n}`;
    case 't': return `${cap(STRING_NAMES[a as Fretted][+b - 1])} string ${+c ? `fret ${c}` : 'open'} (${a})`;
    case 'd': return DRUMS.find((x) => x.id === a)?.name ?? a;
    case 'r': return cellById(a)?.name ?? a;
    case 'm': return `${a} time`;
    case 'v': return `Value: ${({ q: 'quarter', h: 'half', w: 'whole', '8': 'eighth', '16': '16th' } as Record<string, string>)[a.replace(/[rd]$/, '')]}${a.endsWith('r') ? ' rest' : a.endsWith('d') ? ' (dotted)' : ''}`;
    case 's': return SYMBOLS.find((x) => x.id === a)?.name ?? a;
    case 'rm': return ROADMAPS.find((x) => x.id === a)?.title ?? a;
    case 'fb': return `${midiName(+b)} on the ${a} neck`;
    case 'bx': return `${b.replace('Bb', 'B♭')} ${a} shape`;
    case 'vl': return `Valves for ${nameOct(spellMidi(+b, true))}`;
    case 'sl': return `Slide for ${nameOct(spellMidi(+a, true))}`;
    case 'bw': return `${nameOct(fromDia(+b))} on ${a}`;
    case 'sc': return `${SCALES.find((x) => x.id === a)?.name} scale`;
    case 'inv': return ['Root position', '1st inversion', '2nd inversion', '3rd inversion'][+a];
    case 'rn': return `Roman numeral ${['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'][+a - 1]}`;
    case 'cd': return `${CADENCES.find((x) => x.id === a)?.name} cadence`;
    case 'en': return `Enharmonics of ${nameOf(parsePitch(a + '4'))}`;
    case 'tr': return `Transposing: ${TRANSPOSERS.find((x) => x.id === a)?.name}`;
    case 'sf': return `Solfege: ${SOLFEGE[+a - 1]}`;
    case 'er': return `Hearing ${+a === 12 ? 'octaves' : `${a} half steps`}`;
    case 'ec': return `Hearing ${QUALITIES[a]?.name}s`.replace('7ths', '7th chords').replace('4ths', '4th chords');
    case 'ml': return `Melody matching, level ${a}`;
    case 'w': return TERMS.find((x) => x.id === a)?.word ?? a;
    case 'ru': return RUDIMENTS.find((x) => x.id === a)?.name ?? a;
    default: return id;
  }
}
