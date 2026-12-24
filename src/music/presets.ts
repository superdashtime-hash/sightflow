import type { Instrument, State } from '../store';
import { mastery } from '../engine/srs';
import { SYMBOLS } from './symbols';
import type { DrillCfg, DrillType } from './questions';
import type { RhythmCfg } from './rhythm';
import type { Clef } from './theory';

export const INSTRUMENTS: { id: Instrument; name: string; note: string; clefs: Clef[]; grand?: boolean; types: DrillType[]; lessons: string[] }[] = [
  { id: 'piano', name: 'Piano', note: 'Grand staff, chords', clefs: ['treble', 'bass'], grand: true, types: ['notes', 'landmarks', 'intervals', 'keys', 'chords'], lessons: ['staff', 'landmarks', 'intervals', 'values', 'bass', 'grand', 'keysig', 'triads'] },
  { id: 'guitar', name: 'Guitar', note: 'Treble, TAB, lead sheets', clefs: ['treble'], types: ['notes', 'landmarks', 'tab', 'symbols7', 'intervals'], lessons: ['staff', 'landmarks', 'tab', 'values', 'intervals', 'lead', 'nash', 'basstab'] },
  { id: 'voice', name: 'Voice', note: 'Treble, bass, intervals', clefs: ['treble', 'bass'], types: ['notes', 'intervals', 'landmarks', 'keys', 'dynamics'], lessons: ['staff', 'landmarks', 'intervals', 'values', 'keysig', 'bass', 'dyn', 'quality'] },
  { id: 'strings', name: 'Violin / Viola', note: 'Treble, alto', clefs: ['treble', 'alto'], types: ['notes', 'landmarks', 'intervals', 'keys', 'articulation'], lessons: ['staff', 'landmarks', 'intervals', 'values', 'cclefs', 'ledger', 'keysig', 'artic'] },
  { id: 'drums', name: 'Drums', note: 'Percussion clef, rhythm', clefs: ['treble'], types: ['drums', 'values', 'meter', 'dynamics', 'navigation'], lessons: ['values', 'drums', 'meter', 'compound', 'dotted', 'sync', 'odd', 'roads'] },
  { id: 'winds', name: 'Brass / Woodwind', note: 'Treble, bass, transposition', clefs: ['treble', 'bass'], types: ['notes', 'landmarks', 'keys', 'articulation', 'intervals'], lessons: ['staff', 'landmarks', 'values', 'intervals', 'ledger', 'keysig', 'artic', 'bass'] },
  { id: 'general', name: 'General', note: 'A bit of everything', clefs: ['treble', 'bass'], types: ['notes', 'landmarks', 'intervals', 'keys', 'values', 'dynamics'], lessons: ['staff', 'landmarks', 'intervals', 'values', 'bass', 'meter', 'keysig', 'dyn'] },
];
export const instrumentOf = (id: Instrument) => INSTRUMENTS.find((x) => x.id === id)!;

export interface Preset { id: string; name: string; sub: string; group: string; cfg: DrillCfg }
const c = (types: DrillType[], x: Partial<DrillCfg> = {}): DrillCfg => ({ types, clefs: ['treble'], range: 'staff', key: 0, shape: 'single', adaptive: true, ...x });
export const PRESETS: Preset[] = [
  { id: 'landmark', group: 'Find your bearings', name: 'Landmark notes', sub: 'Middle C, Treble G, Bass F', cfg: c(['landmarks'], { clefs: ['treble', 'bass'] }) },
  { id: 'interval', group: 'Find your bearings', name: 'Intervals by shape', sub: 'Steps, skips, 5ths', cfg: c(['intervals'], { clefs: ['treble', 'bass'] }) },
  { id: 'place', group: 'Find your bearings', name: 'Place the note', sub: 'Tap the right line or space', cfg: c(['place'], { clefs: ['treble', 'bass'] }) },
  { id: 'quality', group: 'Find your bearings', name: 'Interval quality', sub: 'Major, minor, perfect', cfg: c(['quality'], { clefs: ['treble', 'bass'] }) },
  { id: 'treble', group: 'Standard notation', name: 'Treble clef', sub: 'One note at a time', cfg: c(['notes'], { range: 'all' }) },
  { id: 'bass', group: 'Standard notation', name: 'Bass clef', sub: 'One note at a time', cfg: c(['notes'], { clefs: ['bass'], range: 'all' }) },
  { id: 'alto', group: 'Standard notation', name: 'Alto clef', sub: 'Viola', cfg: c(['notes'], { clefs: ['alto'], range: 'all' }) },
  { id: 'tenor', group: 'Standard notation', name: 'Tenor clef', sub: 'Cello, bassoon, trombone', cfg: c(['notes'], { clefs: ['tenor'], range: 'all' }) },
  { id: 'grand', group: 'Standard notation', name: 'Grand staff', sub: 'Both hands at once', cfg: c(['notes'], { clefs: ['treble', 'bass'], grand: true, shape: 'measure', range: 'all' }) },
  { id: 'measure', group: 'Standard notation', name: 'Whole measures', sub: 'Four notes in a key', cfg: c(['notes'], { shape: 'measure', key: 'any' }) },
  { id: 'keys', group: 'Keys and accidentals', name: 'Key signatures', sub: 'Circle of fifths', cfg: c(['keys'], { clefs: ['treble', 'bass'] }) },
  { id: 'acc', group: 'Keys and accidentals', name: 'Accidentals', sub: 'Sharps, flats, naturals', cfg: c(['accidentals'], { shape: 'measure' }) },
  { id: 'dblacc', group: 'Keys and accidentals', name: 'Double accidentals', sub: '𝄪 and 𝄫 in a key', cfg: c(['accidentals'], { shape: 'measure', doubles: true, key: 'any' }) },
  { id: 'chords', group: 'Chords and lead sheets', name: 'Chords on the staff', sub: 'Triads to 7ths', cfg: c(['chords'], { clefs: ['treble', 'bass'] }) },
  { id: 'lead', group: 'Chords and lead sheets', name: 'Lead sheets', sub: 'Cmaj7, F♯m7♭5, G/B', cfg: c(['symbols7']) },
  { id: 'nash', group: 'Chords and lead sheets', name: 'Nashville numbers', sub: '1, 4, 5, 6m in any key', cfg: c(['nashville'], { key: 'any' }) },
  { id: 'gtab', group: 'TAB and percussion', name: 'Guitar TAB', sub: 'Six strings, with rhythm', cfg: c(['tab'], { shape: 'measure' }) },
  { id: 'btab', group: 'TAB and percussion', name: 'Bass TAB', sub: 'Four strings, with rhythm', cfg: c(['tab'], { shape: 'measure', instrument: 'bass', clefs: ['bass'] }) },
  { id: 'drums', group: 'TAB and percussion', name: 'Drum notation', sub: 'Every piece of the kit', cfg: c(['drums']) },
  { id: 'meter', group: 'Rhythm reading', name: 'Time signatures', sub: '4/4 to 7/8 by eye', cfg: c(['meter']) },
  { id: 'values', group: 'Rhythm reading', name: 'Note and rest values', sub: 'Dots included', cfg: c(['values']) },
  { id: 'dyn', group: 'Expression and navigation', name: 'Dynamics', sub: 'pp to ff, hairpins', cfg: c(['dynamics']) },
  { id: 'artic', group: 'Expression and navigation', name: 'Articulations', sub: 'Staccato, tenuto, accents', cfg: c(['articulation']) },
  { id: 'road', group: 'Expression and navigation', name: 'Roadmaps', sub: 'Repeats, D.S. al Coda', cfg: c(['roadmap', 'navigation']) },
];
export function todayCfg(s: State): DrillCfg {
  const i = instrumentOf(s.profile.instrument), lv = s.profile.level;
  const types = lv === 0 ? i.types.slice(0, 3) : i.types;
  return c(types, { clefs: lv === 0 && !i.grand && i.id !== 'strings' ? i.clefs.slice(0, 1) : i.clefs, range: lv === 0 ? 'staff' : 'all', key: lv === 2 ? 'any' : 0, shape: lv === 2 ? 'measure' : 'single', grand: i.grand && lv > 0, adaptive: lv < 2 });
}
/** A drill made only of the things the player misses most. */
export function weakSkills(s: State, limit = 12) {
  return Object.entries(s.items).filter(([, v]) => v.n >= 1 && mastery(v) < 0.65).sort((a, b) => mastery(a[1]) - mastery(b[1])).slice(0, limit).map(([id]) => id);
}
export function focusCfg(ids: string[]): DrillCfg | null {
  const map: Record<string, DrillType> = { n: 'notes', a: 'accidentals', i: 'intervals', iq: 'quality', k: 'keys', c: 'chords', nv: 'nashville', t: 'tab', d: 'drums', m: 'meter', v: 'values', rm: 'roadmap' };
  const types = new Set<DrillType>(), clefs = new Set<Clef>();
  let ins: 'guitar' | 'bass' = 'guitar';
  for (const id of ids) {
    const [k, a] = id.split(':');
    if (k === 's') { const g = SYMBOLS.find((x) => x.id === a)?.group; if (g) types.add(g); }
    else if (id === 'c:slash') types.add('symbols7');
    else if (map[k]) types.add(map[k]);
    if (k === 'n') clefs.add(a as Clef);
    if (k === 't') ins = a as 'guitar' | 'bass';
  }
  if (!types.size) return null;
  return c([...types], { clefs: clefs.size ? [...clefs] : ['treble'], range: 'all', instrument: ins, focus: ids });
}
export const RHYTHM_PRESETS: { id: string; name: string; sub: string; cfg: RhythmCfg }[] = [
  { id: 'first', name: 'First beats', sub: 'Quarters and halves in 4/4', cfg: { meter: '4/4', tags: ['rests'], bpm: 70, bars: 2 } },
  { id: 'eighths', name: 'Eighth notes', sub: 'Counting "1 & 2 &"', cfg: { meter: '4/4', tags: ['eighths', 'rests'], bpm: 76, bars: 2 } },
  { id: 'waltz', name: 'Waltz time', sub: 'Three in a bar', cfg: { meter: '3/4', tags: ['eighths'], bpm: 90, bars: 2 } },
  { id: 'dotted', name: 'Dotted rhythms', sub: 'Long–short', cfg: { meter: '4/4', tags: ['dotted', 'eighths'], bpm: 76, bars: 2 } },
  { id: 'sixeight', name: '6/8 groove', sub: 'Two big beats', cfg: { meter: '6/8', tags: ['eighths', 'syncopation'], bpm: 60, bars: 2 } },
  { id: 'sixteen', name: '16th notes', sub: '"1 e & a"', cfg: { meter: '4/4', tags: ['sixteenths', 'eighths'], bpm: 66, bars: 2 } },
  { id: 'sync', name: 'Syncopation', sub: 'Play off the beat', cfg: { meter: '4/4', tags: ['syncopation', 'eighths'], bpm: 80, bars: 2 } },
  { id: 'trip', name: 'Triplets', sub: 'Three against the beat', cfg: { meter: '4/4', tags: ['triplets'], bpm: 72, bars: 2 } },
  { id: 'sync16', name: 'Syncopated 16ths', sub: 'Funk at 90 BPM', cfg: { meter: '4/4', tags: ['syncopation', 'sixteenths'], bpm: 90, bars: 2 } },
  { id: 'five', name: 'Five', sub: '3 + 2 in 5/4', cfg: { meter: '5/4', tags: ['eighths'], bpm: 90, bars: 2 } },
  { id: 'seven', name: 'Seven', sub: '2 + 2 + 3 in 7/8', cfg: { meter: '7/8', tags: ['eighths'], bpm: 100, bars: 2 } },
];
