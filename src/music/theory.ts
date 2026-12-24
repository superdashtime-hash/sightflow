export type Clef = 'treble' | 'bass' | 'alto' | 'tenor';
/** l: letter 0..6 = C..B, a: accidental -2..2, o: scientific octave */
export interface Pitch { l: number; a: number; o: number }

export const LETTERS = ['C', 'D', 'E', 'F', 'G', 'A', 'B'];
const SEMIS = [0, 2, 4, 5, 7, 9, 11];
export const ACC_TEXT: Record<number, string> = { [-2]: '𝄫', [-1]: '♭', 0: '', 1: '♯', 2: '𝄪' };
export const ACC_VEX: Record<number, string> = { [-2]: 'bb', [-1]: 'b', 0: 'n', 1: '#', 2: '##' };

export const mod = (n: number, m: number) => ((n % m) + m) % m;
export const P = (l: number, a: number, o: number): Pitch => ({ l, a, o });
/** Parse "F#4", "Bb3", "Cbb5", "C##4". */
export function parsePitch(s: string): Pitch {
  const m = /^([A-G])(bb|b|##|#)?(-?\d)$/.exec(s);
  if (!m) throw new Error(`Bad pitch ${s}`);
  return P(LETTERS.indexOf(m[1]), { bb: -2, b: -1, '#': 1, '##': 2 }[m[2]] ?? 0, +m[3]);
}
export const midi = (p: Pitch) => 12 * (p.o + 1) + SEMIS[p.l] + p.a;
export const pc = (p: Pitch) => mod(midi(p), 12);
/** Diatonic index: one unit per letter name. */
export const dia = (p: Pitch) => p.o * 7 + p.l;
export const fromDia = (d: number, a = 0) => P(mod(d, 7), a, Math.floor(d / 7));
export const nameOf = (p: Pick<Pitch, 'l' | 'a'>) => LETTERS[p.l] + ACC_TEXT[p.a];
export const nameOct = (p: Pitch) => nameOf(p) + p.o;
export const accLabel = (a: number) => ACC_TEXT[a] || '♮';
export const MODNAMES = ['C', 'C sharp / D flat', 'D', 'D sharp / E flat', 'E', 'F', 'F sharp / G flat', 'G', 'G sharp / A flat', 'A', 'A sharp / B flat', 'B'];
export const midiName = (m: number) => ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'][mod(m, 12)];
export const samePitch = (a: Pitch, b: Pitch) => a.l === b.l && a.a === b.a && a.o === b.o;

/** Diatonic index of the bottom staff line. */
export const CLEF_BOTTOM: Record<Clef, number> = { treble: 30, bass: 18, alto: 24, tenor: 22 };
export const CLEF_NAME: Record<Clef, string> = { treble: 'Treble', bass: 'Bass', alto: 'Alto', tenor: 'Tenor' };
export const CLEFS: Clef[] = ['treble', 'bass', 'alto', 'tenor'];
/** Staff position: 0 = bottom line, 8 = top line, even = line, odd = space. */
export const posOf = (clef: Clef, p: Pitch) => dia(p) - CLEF_BOTTOM[clef];

export const LANDMARKS: Record<Clef, { d: number; name: string }[]> = {
  treble: [
    { d: 28, name: 'Middle C' }, { d: 32, name: 'Treble G' }, { d: 35, name: 'Third-space C' },
    { d: 38, name: 'Top-line F' }, { d: 42, name: 'High C' },
  ],
  bass: [
    { d: 28, name: 'Middle C' }, { d: 24, name: 'Bass F' }, { d: 21, name: 'Second-space C' },
    { d: 18, name: 'Bottom-line G' }, { d: 14, name: 'Low C' },
  ],
  alto: [
    { d: 28, name: 'Middle C' }, { d: 32, name: 'Top-line G' }, { d: 24, name: 'Bottom-line F' },
    { d: 35, name: 'High C' }, { d: 21, name: 'Low C' },
  ],
  tenor: [
    { d: 28, name: 'Middle C' }, { d: 24, name: 'Second-line F' }, { d: 32, name: 'G above the staff' },
    { d: 21, name: 'Low C' }, { d: 35, name: 'High C' },
  ],
};
export function nearestLandmark(clef: Clef, d: number) {
  return LANDMARKS[clef].reduce((a, b) => (Math.abs(b.d - d) < Math.abs(a.d - d) ? b : a));
}
const ORD = ['unison', 'step (2nd)', 'skip (3rd)', '4th', '5th', '6th', '7th', 'octave'];
export function positionHint(clef: Clef, p: Pitch): string {
  const d = dia(p), lm = nearestLandmark(clef, d), diff = d - lm.d, pos = posOf(clef, p);
  const out = pos < 0 ? -pos : pos - 8, side = pos < 0 ? 'below' : 'above';
  const spot = pos < 0 || pos > 8
    ? (out < 2 ? `just ${side} the staff` : `${['one ledger line', 'two ledger lines', 'three ledger lines'][Math.min(3, out >> 1) - 1]} ${side} the staff`)
    : pos % 2 === 0 ? `on line ${pos / 2 + 1}` : `in space ${(pos + 1) / 2}`;
  if (!diff) return `It's ${lm.name}, a landmark ${spot}.`;
  const o = ORD[Math.min(7, Math.abs(diff))];
  return `It sits ${spot}, ${/^[aeiou]/.test(o) ? 'an' : 'a'} ${o} ${diff > 0 ? 'above' : 'below'} ${lm.name}.`;
}

// ---- Keys -------------------------------------------------------------
const SHARP_ORDER = [3, 0, 4, 1, 5, 2, 6];
const MAJOR = ['Cb', 'Gb', 'Db', 'Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#'];
const MINOR = ['Ab', 'Eb', 'Bb', 'F', 'C', 'G', 'D', 'A', 'E', 'B', 'F#', 'C#', 'G#', 'D#', 'A#'];
/** Keys are identified by fifths: -7 (7 flats) .. 7 (7 sharps). */
export const keyVex = (f: number) => MAJOR[f + 7];
export const pretty = (s: string) => s.replace(/#/g, '♯').replace(/([A-G])b/g, '$1♭');
export const keyName = (f: number, minor = false) => pretty((minor ? MINOR : MAJOR)[f + 7]) + (minor ? ' minor' : ' major');
export function keyAcc(f: number, l: number): number {
  if (f > 0) return SHARP_ORDER.slice(0, f).includes(l) ? 1 : 0;
  if (f < 0) return SHARP_ORDER.slice().reverse().slice(0, -f).includes(l) ? -1 : 0;
  return 0;
}
export const keyTonic = (f: number): { l: number; a: number } => {
  const p = parsePitch(MAJOR[f + 7] + '4');
  return { l: p.l, a: p.a };
};
export const keyCount = (f: number) => (f === 0 ? 'no sharps or flats' : `${Math.abs(f)} ${f > 0 ? 'sharp' : 'flat'}${Math.abs(f) > 1 ? 's' : ''}`);

// ---- Chords -----------------------------------------------------------
/** [letter steps above root, semitones above root] */
export const QUALITIES: Record<string, { sym: string; name: string; tones: [number, number][] }> = {
  maj: { sym: '', name: 'major triad', tones: [[0, 0], [2, 4], [4, 7]] },
  m: { sym: 'm', name: 'minor triad', tones: [[0, 0], [2, 3], [4, 7]] },
  '7': { sym: '7', name: 'dominant 7th', tones: [[0, 0], [2, 4], [4, 7], [6, 10]] },
  maj7: { sym: 'maj7', name: 'major 7th', tones: [[0, 0], [2, 4], [4, 7], [6, 11]] },
  m7: { sym: 'm7', name: 'minor 7th', tones: [[0, 0], [2, 3], [4, 7], [6, 10]] },
  dim: { sym: 'dim', name: 'diminished triad', tones: [[0, 0], [2, 3], [4, 6]] },
  aug: { sym: 'aug', name: 'augmented triad', tones: [[0, 0], [2, 4], [4, 8]] },
  sus4: { sym: 'sus4', name: 'suspended 4th', tones: [[0, 0], [3, 5], [4, 7]] },
  '6': { sym: '6', name: 'major 6th chord', tones: [[0, 0], [2, 4], [4, 7], [5, 9]] },
  m7b5: { sym: 'm7♭5', name: 'half-diminished', tones: [[0, 0], [2, 3], [4, 6], [6, 10]] },
  dim7: { sym: 'dim7', name: 'diminished 7th', tones: [[0, 0], [2, 3], [4, 6], [6, 9]] },
  sus2: { sym: 'sus2', name: 'suspended 2nd', tones: [[0, 0], [1, 2], [4, 7]] },
};
export function above(root: Pitch, steps: number, semis: number): Pitch {
  const p = fromDia(dia(root) + steps);
  p.a = midi(root) + semis - midi(p);
  return p;
}
export const chordTones = (root: Pitch, q: string) => QUALITIES[q].tones.map(([s, n]) => above(root, s, n));
export const chordSym = (root: Pick<Pitch, 'l' | 'a'>, q: string) => nameOf(root) + QUALITIES[q].sym;

/** Diatonic triads by scale degree (1-based) with Nashville spelling. */
export const NASHVILLE = [
  { n: '1', q: 'maj' }, { n: '2m', q: 'm' }, { n: '3m', q: 'm' }, { n: '4', q: 'maj' },
  { n: '5', q: 'maj' }, { n: '6m', q: 'm' }, { n: '7°', q: 'dim' },
];
export function degreeRoot(f: number, degree: number, octave = 4): Pitch {
  const t = keyTonic(f);
  const p = fromDia(octave * 7 + t.l + degree - 1);
  p.a = keyAcc(f, p.l);
  return p;
}

export function intervalQuality(a: Pitch, b: Pitch): string {
  const [lo, hi] = midi(a) <= midi(b) ? [a, b] : [b, a];
  const steps = dia(hi) - dia(lo), semis = midi(hi) - midi(lo);
  const base = [0, 2, 4, 5, 7, 9, 11, 12][steps], perfect = [0, 3, 4, 7].includes(steps);
  const d = semis - base;
  const q = perfect ? { 0: 'Perfect', 1: 'Augmented', [-1]: 'Diminished' }[d] : { 0: 'Major', [-1]: 'Minor', 1: 'Augmented', [-2]: 'Diminished' }[d];
  return `${q ?? '?'} ${['unison', '2nd', '3rd', '4th', '5th', '6th', '7th', 'octave'][steps]}`;
}

// ---- Fretted instruments ----------------------------------------------
/** Sounding MIDI pitch of each open string, string 1 (highest) first. */
export const TUNING = { guitar: [64, 59, 55, 50, 45, 40], bass: [43, 38, 33, 28], ukulele: [69, 64, 60, 67], mandolin: [76, 69, 62, 55], banjo: [62, 59, 55, 50, 67] };
/** Written minus sounding pitch on these instruments' staff notation. */
export const FRET_SHIFT = { guitar: 12, bass: 12, ukulele: 0, mandolin: 0, banjo: 12 };
export const STRING_NAMES = { guitar: ['high E', 'B', 'G', 'D', 'A', 'low E'], bass: ['G', 'D', 'A', 'E'], ukulele: ['A', 'E', 'C', 'G'], mandolin: ['E', 'A', 'D', 'G'], banjo: ['high D', 'B', 'G', 'low D', 'short G'] };
export function spellMidi(m: number, flats = false): Pitch {
  const c = mod(m, 12), o = Math.floor(m / 12) - 1;
  const nat = SEMIS.indexOf(c);
  if (nat >= 0) return P(nat, 0, o);
  return flats ? P(SEMIS.indexOf(c + 1), -1, o) : P(SEMIS.indexOf(c - 1), 1, o);
}
