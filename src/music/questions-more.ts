import { BOWED, BOXES, bowedFinger, instrumentOf, slideFor, valvesFor, type Bowed, type Fretted } from './instruments';
import type { Answer, Ctx, DrillCfg, DrillType, Question, Sound } from './questions';
import type { Score, SNote } from './score';
import { RUDIMENTS, TERMS } from './symbols';
import {
  CLEF_BOTTOM, FRET_SHIFT, P, QUALITIES, STRING_NAMES, TUNING, above, chordSym, chordTones, degreeRoot, dia, fromDia, keyAcc, keyName, keyTonic, midi, mod, nameOf, nameOct,
  parsePitch, spellMidi, type Clef, type Pitch,
} from './theory';

export interface Kit {
  cfg: DrillCfg; ctx: Ctx; clef: Clef; rng: () => number;
  any: <T>(a: readonly T[]) => T;
  shuffle: <T>(a: T[]) => T[];
  choice: (correct: string, wrong: string[], sort?: (a: string, b: string) => number) => Answer;
  open: <T>(list: T[], id: (x: T) => string, start: number) => T;
  key: () => number;
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** [letter step, semitones] above the tonic. */
export const SCALES: { id: string; name: string; tones: [number, number][]; tip: string }[] = [
  { id: 'major', name: 'Major', tones: [[0, 0], [1, 2], [2, 4], [3, 5], [4, 7], [5, 9], [6, 11], [7, 12]], tip: 'Half steps fall between 3–4 and 7–8.' },
  { id: 'minor', name: 'Natural minor', tones: [[0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 8], [6, 10], [7, 12]], tip: 'The 3rd, 6th and 7th are all a half step lower than in major.' },
  { id: 'harm', name: 'Harmonic minor', tones: [[0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 8], [6, 11], [7, 12]], tip: 'Natural minor with a raised 7th, leaving a wide gap before it.' },
  { id: 'pent', name: 'Major pentatonic', tones: [[0, 0], [1, 2], [2, 4], [4, 7], [5, 9], [7, 12]], tip: 'Major without its 4th and 7th: five notes and no half steps.' },
  { id: 'mpent', name: 'Minor pentatonic', tones: [[0, 0], [2, 3], [3, 5], [4, 7], [6, 10], [7, 12]], tip: 'Natural minor without its 2nd and 6th.' },
  { id: 'dorian', name: 'Dorian', tones: [[0, 0], [1, 2], [2, 3], [3, 5], [4, 7], [5, 9], [6, 10], [7, 12]], tip: 'Natural minor with a raised 6th.' },
  { id: 'mixo', name: 'Mixolydian', tones: [[0, 0], [1, 2], [2, 4], [3, 5], [4, 7], [5, 9], [6, 10], [7, 12]], tip: 'Major with a lowered 7th.' },
  { id: 'lydian', name: 'Lydian', tones: [[0, 0], [1, 2], [2, 4], [3, 6], [4, 7], [5, 9], [6, 11], [7, 12]], tip: 'Major with a raised 4th.' },
  { id: 'phryg', name: 'Phrygian', tones: [[0, 0], [1, 1], [2, 3], [3, 5], [4, 7], [5, 8], [6, 10], [7, 12]], tip: 'Natural minor with a lowered 2nd.' },
];
const ROMAN = ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'];
export const CADENCES: { id: string; name: string; from: number[]; to: number; tip: string }[] = [
  { id: 'auth', name: 'Authentic', from: [5], to: 1, tip: 'V to I: the strongest ending, like a period.' },
  { id: 'half', name: 'Half', from: [1, 4, 2], to: 5, tip: 'Anything that stops on V: a comma, waiting for more.' },
  { id: 'plagal', name: 'Plagal', from: [4], to: 1, tip: 'IV to I: the "Amen" ending.' },
  { id: 'decep', name: 'Deceptive', from: [5], to: 6, tip: 'V promises I but lands on vi.' },
];
export const SOLFEGE = ['Do', 'Re', 'Mi', 'Fa', 'Sol', 'La', 'Ti'];
/** Transposing instruments: letter steps and semitones from written down to sounding. */
export const TRANSPOSERS: { id: string; name: string; steps: number; semis: number }[] = [
  { id: '2', name: 'B♭ trumpet or clarinet', steps: 1, semis: 2 }, { id: '9', name: 'E♭ alto sax', steps: 5, semis: 9 }, { id: '7', name: 'F horn', steps: 4, semis: 7 },
  { id: '14', name: 'B♭ tenor sax', steps: 8, semis: 14 }, { id: '21', name: 'E♭ baritone sax', steps: 12, semis: 21 },
];
const EAR: [number, number, string][] = [[4, 7, 'Perfect 5th'], [7, 12, 'Octave'], [2, 4, 'Major 3rd'], [1, 2, 'Major 2nd'], [3, 5, 'Perfect 4th'], [2, 3, 'Minor 3rd'], [1, 1, 'Minor 2nd'], [5, 9, 'Major 6th'], [6, 10, 'Minor 7th'], [5, 8, 'Minor 6th'], [6, 11, 'Major 7th'], [3, 6, 'Tritone']];
const EAR_TIP: Record<number, string> = { 1: 'two neighbors, tense: the Jaws theme', 2: 'the first two notes of a major scale', 3: 'the start of Greensleeves', 4: 'the start of Kumbaya', 5: 'Here Comes the Bride', 6: 'restless, wanting to move', 7: 'Twinkle, Twinkle, between the second and third notes', 8: 'a minor chord stretched wide', 9: 'My Bonnie Lies Over the Ocean', 10: 'the opening leap of Somewhere from West Side Story', 11: 'a half step short of an octave', 12: 'Somewhere Over the Rainbow' };

const seqScore = (clef: Clef, ps: Pitch[], dur: SNote['dur'] = 'q', x: Partial<Score> = {}): Score => ({ clef, measures: [{ notes: ps.map((p) => ({ keys: [p], dur })) }], ...x });
const chordScore = (clef: Clef, ps: Pitch[], x: Partial<Score> = {}): Score => ({ clef, measures: [{ notes: [{ keys: ps, dur: 'w' }] }], ...x });
/** Move a set of pitches by octaves so its lowest note sits near the bottom of the clef. */
export function seat(clef: Clef, ps: Pitch[], lift = 0): Pitch[] {
  const b = CLEF_BOTTOM[clef] - 2 + lift, low = Math.min(...ps.map(dia)), shift = Math.ceil((b - low) / 7);
  return ps.map((p) => ({ ...p, o: p.o + shift }));
}
const notes = (ps: Pitch[], chord = false): Sound => ({ type: 'notes', midis: ps.map(midi), chord });

export function frettedOf(cfg: DrillCfg): Fretted { return cfg.instrument ?? instrumentOf(cfg.ins ?? '').fretted ?? 'guitar'; }
export const tabClef = (f: Fretted): Score['clef'] => (f === 'guitar' ? 'guitar' : f === 'banjo' ? 'tab5' : 'bass4');

export function makeMore(type: DrillType, k: Kit): Question {
  const { cfg, clef, rng, any, shuffle, choice, open } = k;
  const none: Sound = { type: 'none' };
  const roots = [[0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0], [6, -1], [2, -1], [6, 0], [5, -1], [3, 1]] as const;
  switch (type) {
    case 'fretboard': {
      const ins = frettedOf(cfg), tun = TUNING[ins], ms: number[] = [];
      for (let f = 0; f <= 4; f++) tun.forEach((t, i) => { if (!(ins === 'banjo' && i === 4) && spellMidi(t + f).a === 0 && !ms.includes(t + f)) ms.push(t + f); });
      const m = open(ms, (x) => `fb:${ins}:${x}`, 6), p = spellMidi(m), w = { ...p, o: p.o + FRET_SHIFT[ins] / 12 }, c: Clef = ins === 'bass' ? 'bass' : 'treble';
      const spots = tun.flatMap((t, i) => (m - t >= 0 && m - t <= 5 && !(ins === 'banjo' && i === 4) ? [`${STRING_NAMES[ins][i]} string ${m - t ? `fret ${m - t}` : 'open'}`] : []));
      return { type, clef: c, skill: `fb:${ins}:${m}`, accidentals: false, prompt: `Tap this note on the ${ins === 'bass' ? 'bass' : ins} neck`, score: chordScore(c, [w]), answer: { kind: 'fret', ins, midi: m }, explain: `${nameOf(p)} is on the ${spots.join(', or the ')}.`, sound: { type: 'notes', midis: [m] } };
    }
    case 'chordbox': {
      const f = frettedOf(cfg), ins = (f in BOXES ? f : 'guitar') as keyof typeof BOXES, names = Object.keys(BOXES[ins]);
      const n = open(names, (x) => `bx:${ins}:${x}`, 5), frets = BOXES[ins][n], tun = [...TUNING[ins]].reverse(), pretty = (x: string) => x.replace('Bb', 'B♭');
      const midis = [...frets].flatMap((ch, i) => (ch === 'x' ? [] : [tun[i] + +ch]));
      return { type, skill: `bx:${ins}:${n}`, accidentals: false, prompt: `Which ${ins} chord is this?`, score: null, visual: { kind: 'box', frets }, answer: choice(pretty(n), names.filter((x) => x !== n).map(pretty)), explain: `This is ${pretty(n)}: ${frets.split('').join(' ')} from the ${ins === 'guitar' ? 'low E string' : 'left-hand line'}. x means do not play that string.`, sound: { type: 'notes', midis: midis.sort((a, b) => a - b), chord: true } };
    }
    case 'valves': case 'slide': {
      const own = instrumentOf(cfg.ins ?? ''), ins = type === 'slide' ? instrumentOf('trombone') : own.valves !== undefined ? own : instrumentOf('trumpet');
      const c: Clef = ins.clefs[0], off = ins.valves ?? 0, lo = dia(parsePitch(ins.low)), hi = dia(parsePitch(ins.high)), mid = CLEF_BOTTOM[c] + 3;
      const list = Array.from({ length: hi - lo + 1 }, (_, i) => lo + i).sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
      const key = cfg.adaptive ? (type === 'slide' || off ? -2 : 0) : any([0, -1, -2, 1]);
      const pool = list.map((d) => { const p = fromDia(d); p.a = keyAcc(key, p.l); return p; }).filter((p) => (type === 'slide' ? slideFor(p) : valvesFor(p, off)) !== null);
      const id = (p: Pitch) => (type === 'slide' ? `sl:${midi(p)}` : `vl:${off}:${midi(p)}`);
      const p = open(pool, id, 6);
      const base = { type, clef: c, skill: id(p), accidentals: false, score: chordScore(c, [p], { key }), sound: notes([p]) };
      if (type === 'slide') { const s = slideFor(p)!; return { ...base, prompt: 'Which slide position?', answer: choice(`Position ${s}`, [1, 2, 3, 4, 5, 6, 7].filter((x) => x !== s).sort((a, b) => Math.abs(a - s) - Math.abs(b - s)).slice(0, 4).map((x) => `Position ${x}`), (a, b) => a.localeCompare(b)), explain: `${nameOct(p)} is in position ${s}. Each position further out lowers the note a half step.` }; }
      const v = valvesFor(p, off)!;
      return { ...base, prompt: 'Press the valves for this note', answer: { kind: 'valves', combo: v }, explain: `${nameOf(p)} is ${v === '0' ? 'open, no valves' : `valve${v.length > 1 ? 's' : ''} ${v.split('').join(' and ')}`}. Valve 1 lowers a whole step, 2 a half step, 3 a step and a half.` };
    }
    case 'bowed': {
      const ins: Bowed = instrumentOf(cfg.ins ?? '').bowed ?? 'violin', { clef: c, strings } = BOWED[ins];
      const start = dia(parsePitch(strings[0])), list = Array.from({ length: 16 }, (_, i) => start + i).filter((d) => bowedFinger(ins, d));
      const openD = strings.map((s) => dia(parsePitch(s))), dist = (d: number) => Math.min(...openD.map((o) => (d >= o ? d - o : 9)));
      const d = open([...list].sort((a, b) => dist(a) - dist(b)), (x) => `bw:${ins}:${x}`, 6), ans = bowedFinger(ins, d)!, p = fromDia(d);
      const say = (s: string, f: number) => `${s} string, ${f ? `finger ${f}` : 'open'}`;
      const wrong = strings.flatMap((s) => [0, 1, 2, 3].map((f) => ({ s: s[0], f }))).filter((x) => x.s === ans.string || Math.abs(x.f - ans.finger) < 1);
      return { type, clef: c, skill: `bw:${ins}:${d}`, accidentals: false, prompt: `Where is this on the ${ins}, first position?`, score: chordScore(c, [p]), answer: choice(say(ans.string, ans.finger), wrong.map((x) => say(x.s, x.f))), explain: `${nameOf(p)}: ${say(ans.string, ans.finger)}.${ans.finger ? ' Count up from the open string.' : ' Open strings are your landmarks.'}`, sound: notes([p]) };
    }
    case 'scales': {
      const s = open(SCALES, (x) => `sc:${x.id}`, 3);
      let ps: Pitch[];
      do { const [l, a] = any(roots); const r = P(l, a, 4); ps = seat(clef, s.tones.map(([st, sm]) => above(r, st, sm))); } while (ps.some((p) => Math.abs(p.a) > 1));
      const rn = nameOf(ps[0]);
      return { type, clef, skill: `sc:${s.id}`, accidentals: false, prompt: `Which scale starts on this ${rn}?`, score: seqScore(clef, ps), answer: choice(s.name, SCALES.map((x) => x.name)), explain: `${rn} ${s.name.toLowerCase()}. ${s.tip}`, sound: notes(ps) };
    }
    case 'inversions': {
      const n = open([0, 1, 2, 3], (x) => `inv:${x}`, 3), q = n === 3 ? any(['7', 'm7', 'maj7']) : any(['maj', 'm', 'maj', 'm', '7']);
      let ps: Pitch[];
      do { const [l, a] = any(roots); ps = chordTones(P(l, a, 4), q); } while (ps.some((p) => Math.abs(p.a) > 1));
      const root = ps[0], names = ['Root position', '1st inversion', '2nd inversion', '3rd inversion'];
      for (let i = 0; i < n; i++) ps.push({ ...ps[0], o: ps.shift()!.o + 1 });
      ps = seat(clef, ps);
      return { type, clef, skill: `inv:${n}`, accidentals: false, prompt: `${chordSym(root, q)}: which inversion?`, score: chordScore(clef, ps), answer: choice(names[n], names.slice(0, q.includes('7') ? 4 : 3), (a, b) => names.indexOf(a) - names.indexOf(b)), explain: `${nameOf(ps[0])} is at the bottom, the ${['root', '3rd', '5th', '7th'][n]} of ${chordSym(root, q)}. ${n ? 'Look for the gap of a 4th or 2nd: the note on top of that gap is the root.' : 'All skips and no gaps means root position.'}`, sound: notes(ps, true) };
    }
    case 'roman': {
      const deg = open([1, 5, 4, 6, 2, 3, 7], (d) => `rn:${d}`, 4), f = k.key(), root = degreeRoot(f, deg), q = ['maj', 'm', 'm', 'maj', 'maj', 'm', 'dim'][deg - 1], ps = seat(clef, chordTones(root, q));
      return { type, clef, skill: `rn:${deg}`, accidentals: false, prompt: `In ${keyName(f)}, which chord is this?`, score: chordScore(clef, ps, { key: f }), answer: choice(ROMAN[deg - 1], ROMAN), explain: `${chordSym(root, q)} is built on note ${deg} of ${keyName(f)}: ${ROMAN[deg - 1]}. Capitals are major, lowercase is minor, ° is diminished.`, sound: notes(ps, true) };
    }
    case 'cadence': {
      const c = open(CADENCES, (x) => `cd:${x.id}`, 2), f = k.key(), from = any(c.from);
      const chord = (deg: number): SNote & { ps: Pitch[] } => {
        const r = degreeRoot(f, deg), q = ['maj', 'm', 'm', 'maj', 'maj', 'm', 'dim'][deg - 1];
        // Keep the right hand close together by inverting around the staff.
        const up = chordTones(r, q).map((p) => { const d = dia(p); const o = Math.ceil((29 - d) / 7); return { ...p, o: p.o + o }; }).sort((a, b) => midi(a) - midi(b));
        const low = seat('bass', [r])[0];
        return { keys: up, bass: [low], dur: 'h', ps: [low, ...up] };
      };
      const a = chord(from), b = chord(c.to);
      return { type, clef: 'treble', skill: `cd:${c.id}`, accidentals: false, prompt: `${keyName(f)}: which cadence is this?`, score: { clef: 'grand', key: f, measures: [{ notes: [a, b].map(({ ps: _, ...n }) => n), final: true }] }, answer: choice(c.name, CADENCES.map((x) => x.name)), explain: `${ROMAN[from - 1]} to ${ROMAN[c.to - 1]}. ${c.tip}`, sound: { type: 'chords', chords: [a.ps.map(midi), b.ps.map(midi)] } };
    }
    case 'enharm': {
      const pairs: [string, string][] = [['F#', 'Gb'], ['C#', 'Db'], ['G#', 'Ab'], ['D#', 'Eb'], ['A#', 'Bb'], ['E', 'Fb'], ['F', 'E#'], ['B', 'Cb'], ['C', 'B#']];
      const pr = open(pairs, (x) => `en:${x[0]}`, 4), flip = rng() < 0.5, nm = (s: string) => nameOf(parsePitch(s + '4'));
      const [show, ans] = flip ? [pr[1], pr[0]] : pr, p = seat(clef, [parsePitch(show + '4')], 2)[0];
      const near = pairs.flat().filter((x) => x !== show && mod(midi(parsePitch(x + '4')) - midi(parsePitch(show + '4')), 12) !== 0);
      return { type, clef, skill: `en:${pr[0]}`, accidentals: false, prompt: 'Which name is the same key on a piano?', score: chordScore(clef, [p]), answer: choice(nm(ans), shuffle(near).map(nm)), explain: `${nm(show)} and ${nm(ans)} are the same sound with two spellings.`, sound: notes([p]) };
    }
    case 'concert': {
      const own = TRANSPOSERS.find((t) => t.id === String(instrumentOf(cfg.ins ?? '').transpose));
      const t = own && rng() < 0.7 ? own : open(TRANSPOSERS, (x) => `tr:${x.id}`, 3);
      const w = fromDia(29 + Math.floor(rng() * 9)), c = above(w, -t.steps, -t.semis);
      return { type, clef: 'treble', skill: `tr:${t.id}`, accidentals: false, prompt: `${t.name} plays this written note. What concert pitch sounds?`, score: chordScore('treble', [w]), answer: choice(nameOf(c), [nameOf(w), ...[1, 3, 4, 5, 9].filter((s) => s !== t.semis % 12).map((s) => nameOf(spellMidi(midi(w) - s, true)))]), explain: `A written C sounds as the instrument's key. For ${t.name}, everything sounds ${t.semis > 12 ? 'an octave plus ' : ''}${{ 2: 'a whole step', 9: 'a major 6th', 7: 'a perfect 5th' }[t.semis > 12 ? t.semis - 12 : t.semis as 2]} lower: ${nameOf(w)} becomes ${nameOf(c)}.`, sound: notes([c]) };
    }
    case 'solfege': {
      const deg = open([1, 3, 5, 2, 6, 4, 7], (d) => `sf:${d}`, 3), f = k.key(), t = keyTonic(f), [doP] = seat(clef, [P(t.l, t.a, 4)]), p = fromDia(dia(doP) + deg - 1);
      p.a = keyAcc(f, p.l);
      return { type, clef, skill: `sf:${deg}`, accidentals: false, prompt: 'The first note is Do. Sing the second. What is it?', score: { clef, key: f, measures: [{ notes: [{ keys: [doP], dur: 'h', color: 'var(--mute)' }, { keys: [p], dur: 'h' }] }] }, answer: choice(SOLFEGE[deg - 1], SOLFEGE), explain: `${nameOf(p)} is note ${deg} of ${keyName(f)}: ${SOLFEGE[deg - 1]}.`, sound: notes([doP, p]) };
    }
    case 'ear': {
      const e = open(EAR, (x) => `er:${x[1]}`, 3), up = rng() < 0.75;
      let a: Pitch, b: Pitch;
      do { const [l, ac] = any(roots); [a, b] = seat(clef, [P(l, ac, 4), above(P(l, ac, 4), e[0], e[1])]); } while (Math.abs(b.a) > 1);
      const ps = up ? [a, b] : [b, a];
      return { type, clef, skill: `er:${e[1]}`, accidentals: false, prompt: 'Listen. Which interval is it?', score: null, listen: true, reveal: seqScore(clef, ps, 'h'), answer: choice(e[2], EAR.filter((x) => Math.abs(x[1] - e[1]) <= 5).map((x) => x[2])), explain: `${e[2]}, ${e[1]} half steps${up ? ' up' : ' down'}. Going up it sounds like ${EAR_TIP[e[1]]}.`, sound: notes(ps) };
    }
    case 'earchord': {
      const q = open(['maj', 'm', 'dim', '7', 'aug', 'maj7', 'm7', 'sus4'], (x) => `ec:${x}`, 2), list = ['maj', 'm', 'dim', '7', 'aug', 'maj7', 'm7', 'sus4'];
      const ps = chordTones(P(any([0, 3, 4]), 0, 4), q), feel: Record<string, string> = { maj: 'bright and settled', m: 'darker, but settled', dim: 'tight and anxious', '7': 'bluesy, leaning forward', aug: 'floating and unresolved', maj7: 'soft and jazzy', m7: 'mellow and smooth', sus4: 'open, waiting to resolve' };
      return { type, clef: 'treble', skill: `ec:${q}`, accidentals: false, prompt: 'Listen. What kind of chord is it?', score: null, listen: true, reveal: chordScore('treble', ps), answer: choice(cap(QUALITIES[q].name), list.map((x) => cap(QUALITIES[x].name))), explain: `${cap(QUALITIES[q].name)}: ${feel[q]}.`, sound: notes(ps, true) };
    }
    case 'melody': {
      const lv = open([1, 2, 3], (x) => `ml:${x}`, 1), f = cfg.key === 'any' ? any([0, 1, -1]) : cfg.key, b = CLEF_BOTTOM[clef], n = lv === 1 ? 4 : 5;
      const line = [b + 2 + Math.floor(rng() * 4)];
      while (line.length < n) { const s = any(lv === 1 ? [-1, 1, 1, -1, 2] : lv === 2 ? [-2, -1, 1, 2, 2] : [-4, -2, -1, 1, 2, 3, 4]), x = line[line.length - 1] + s; if (x >= b - 1 && x <= b + 9) line.push(x); }
      const variants = new Set([line.join()]), all = [line];
      while (all.length < 3) { const v = [...line], i = 1 + Math.floor(rng() * (n - 1)), s = any([-2, -1, 1, 2]); for (let j = i; j < n; j++) if (j === i || rng() < 0.5) v[j] += s; if (!variants.has(v.join()) && v.every((x) => x >= b - 2 && x <= b + 10)) { variants.add(v.join()); all.push(v); } }
      const real = (v: number[]) => v.map((d) => { const p = fromDia(d); p.a = keyAcc(f, p.l); return p; });
      const order = shuffle([0, 1, 2]), scores = order.map((i) => seqScore(clef, real(all[i]), 'q', { key: f, description: `Melody ${'ABC'[order.indexOf(i)]}` }));
      return { type, clef, skill: `ml:${lv}`, accidentals: false, prompt: 'Listen. Which line did you hear?', score: null, listen: true, answer: { kind: 'choice', options: ['A', 'B', 'C'], correct: order.indexOf(0), scores }, explain: `It was ${'ABC'[order.indexOf(0)]}. Follow the shape: up, down, step or leap, before you worry about names.`, sound: notes(real(line)) };
    }
    case 'tempo': case 'terms': {
      const list = TERMS.filter((t) => t.kind === type), t = open(list, (x) => `w:${x.id}`, 4), rev = rng() < 0.35;
      return { type, skill: `w:${t.id}`, accidentals: false, prompt: rev ? 'Which word means this?' : 'What does this mean?', big: rev ? undefined : t.word, sub: rev ? cap(t.meaning) : undefined, score: null, answer: rev ? choice(t.word, list.map((x) => x.word)) : choice(cap(t.meaning), list.map((x) => cap(x.meaning))), explain: `${t.word}: ${t.meaning}.`, sound: none };
    }
    case 'rudiments': {
      const r = open(RUDIMENTS, (x) => `ru:${x.id}`, 3), st = r.sticks.split(' '), group = st.length === 12 ? 6 : 4;
      return { type, skill: `ru:${r.id}`, accidentals: false, prompt: 'Which rudiment has this sticking?', score: { clef: 'rhythm', measures: [{ notes: st.map((lab, i) => ({ dur: '16', lab, beam: Math.floor(i / group) })) }], description: `Sticking ${r.sticks}` }, answer: choice(r.name, RUDIMENTS.map((x) => x.name)), explain: `${r.name}: ${r.sticks}. ${r.tip}`, sound: { type: 'drum', id: 'snare' } };
    }
    default: throw new Error(`Unknown drill ${type}`);
  }
}
