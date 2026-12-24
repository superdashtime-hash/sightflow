import { mastery } from '../engine/srs';
import type { State } from '../store';
import { BOXES, instrumentOf, spanOf, type Family, type Fretted, type Instrument } from './instruments';
import type { DrillCfg, DrillType } from './questions';
import type { RhythmCfg } from './rhythm';
import { SYMBOLS, TERMS } from './symbols';
import type { Clef } from './theory';

const FAMILY: Record<Family, { types: DrillType[]; path: string[] }> = {
  keys: { types: ['notes', 'landmarks', 'intervals', 'keys', 'chords', 'inversions', 'roman'], path: ['bass', 'grand', 'shapes', 'keysig', 'triads', 'inversions', 'majorscale', 'cadences', 'ahead'] },
  frets: { types: ['notes', 'landmarks', 'tab', 'fretboard', 'chordbox', 'symbols7', 'intervals'], path: ['values', 'count', 'keysig', 'nash', 'modes', 'ahead'] },
  strings: { types: ['notes', 'landmarks', 'bowed', 'intervals', 'keys', 'bowing', 'terms'], path: ['shapes', 'values', 'dotted', 'keysig', 'inkey', 'majorscale', 'ahead'] },
  voice: { types: ['notes', 'intervals', 'solfege', 'ear', 'melody', 'keys', 'dynamics'], path: ['shapes', 'audiation', 'values', 'keysig', 'dyn', 'pickup', 'ahead'] },
  wood: { types: ['notes', 'landmarks', 'intervals', 'keys', 'articulation', 'scales', 'concert'], path: ['shapes', 'values', 'artic', 'keysig', 'inkey', 'majorscale', 'ahead'] },
  brass: { types: ['notes', 'landmarks', 'valves', 'slide', 'keys', 'articulation', 'concert'], path: ['shapes', 'values', 'artic', 'keysig', 'inkey', 'dotted', 'ahead'] },
  perc: { types: ['drums', 'rudiments', 'values', 'meter', 'dynamics', 'navigation', 'tempo'], path: ['values', 'meter', 'count', 'compound', 'dotted', 'sync', 'swing', 'odd', 'roads'] },
  general: { types: ['notes', 'landmarks', 'intervals', 'keys', 'values', 'dynamics', 'ear', 'symbols7'], path: ['values', 'bass', 'shapes', 'meter', 'count', 'keysig', 'majorscale', 'earintervals', 'dyn', 'ahead'] },
};
/** Can this instrument answer this kind of question? */
const fits = (i: Instrument, t: DrillType) => ({ tab: !!i.fretted, fretboard: !!i.fretted, chordbox: !!i.fretted && i.fretted in BOXES, valves: i.valves !== undefined, slide: !!i.slide, bowed: !!i.bowed, concert: [2, 9, 7, 14, 21].includes(i.transpose), drums: !!i.drums, rudiments: !!i.drums } as Partial<Record<DrillType, boolean>>)[t] ?? true;
export function typesFor(i: Instrument): DrillType[] {
  if (i.family === 'perc' && !i.drums) return ['notes', 'landmarks', 'intervals', 'keys', 'scales', 'values', 'chords'];
  return FAMILY[i.family].types.filter((t) => fits(i, t));
}
export function pathFor(i: Instrument): string[] {
  const first = i.drums ? ['staff'] : ['staff', 'landmarks', 'intervals'], own = i.lessons ?? [];
  const rest = i.family === 'perc' && !i.drums ? ['values', 'count', 'triads', 'majorscale', 'ahead'] : FAMILY[i.family].path;
  return [...new Set([...first, ...own.slice(0, 2), ...rest.slice(0, 3), ...own.slice(2), ...rest.slice(3)])];
}
/** Point a generic drill at the player's own instrument when that makes sense. */
export function personalize(cfg: DrillCfg, i: Instrument): DrillCfg {
  const out = { ...cfg };
  if (cfg.types.some((t) => (t === 'valves' || t === 'bowed' || t === 'concert') && fits(i, t))) out.ins = i.id;
  if (!cfg.instrument && i.fretted) out.instrument = i.fretted;
  return out;
}

export interface Preset { id: string; name: string; sub: string; group: string; cfg: DrillCfg }
const c = (types: DrillType[], x: Partial<DrillCfg> = {}): DrillCfg => ({ types, clefs: ['treble'], range: 'staff', key: 0, shape: 'single', adaptive: true, ...x });
export const PRESETS: Preset[] = [
  { id: 'landmark', group: 'Find your bearings', name: 'Landmark notes', sub: 'Middle C, Treble G, Bass F', cfg: c(['landmarks'], { clefs: ['treble', 'bass'] }) },
  { id: 'interval', group: 'Find your bearings', name: 'Intervals by shape', sub: 'Steps, skips, 5ths', cfg: c(['intervals'], { clefs: ['treble', 'bass'] }) },
  { id: 'place', group: 'Find your bearings', name: 'Place the note', sub: 'Tap the right line or space', cfg: c(['place'], { clefs: ['treble', 'bass'] }) },
  { id: 'quality', group: 'Find your bearings', name: 'Interval quality', sub: 'Major, minor, perfect', cfg: c(['quality'], { clefs: ['treble', 'bass'] }) },
  { id: 'allclefs', group: 'Find your bearings', name: 'Clef switcher', sub: 'Four clefs, shuffled', cfg: c(['notes'], { clefs: ['treble', 'bass', 'alto', 'tenor'] }) },
  { id: 'enharm', group: 'Find your bearings', name: 'Enharmonic notes', sub: 'F♯ is G♭', cfg: c(['enharm'], {}) },
  { id: 'treble', group: 'Standard notation', name: 'Treble clef', sub: 'One note at a time', cfg: c(['notes'], { range: 'all' }) },
  { id: 'bass', group: 'Standard notation', name: 'Bass clef', sub: 'One note at a time', cfg: c(['notes'], { clefs: ['bass'], range: 'all' }) },
  { id: 'alto', group: 'Standard notation', name: 'Alto clef', sub: 'Viola', cfg: c(['notes'], { clefs: ['alto'], range: 'all' }) },
  { id: 'tenor', group: 'Standard notation', name: 'Tenor clef', sub: 'Cello, bassoon, trombone', cfg: c(['notes'], { clefs: ['tenor'], range: 'all' }) },
  { id: 'grand', group: 'Standard notation', name: 'Grand staff', sub: 'Both hands at once', cfg: c(['notes'], { clefs: ['treble', 'bass'], grand: true, shape: 'measure', range: 'all' }) },
  { id: 'measure', group: 'Standard notation', name: 'Whole measures', sub: 'Four notes in a key', cfg: c(['notes'], { shape: 'measure', key: 'any' }) },
  { id: 'ledgerup', group: 'Standard notation', name: 'Treble ledger lines', sub: 'Above and below', cfg: c(['notes'], { range: 'ledger' }) },
  { id: 'ledgerbass', group: 'Standard notation', name: 'Bass ledger lines', sub: 'Above and below', cfg: c(['notes'], { clefs: ['bass'], range: 'ledger' }) },
  { id: 'grandkey', group: 'Standard notation', name: 'Grand staff in a key', sub: 'Both hands, any key', cfg: c(['notes'], { clefs: ['treble', 'bass'], grand: true, shape: 'measure', key: 'any', range: 'all' }) },
  { id: 'keys', group: 'Keys and accidentals', name: 'Key signatures', sub: 'Circle of fifths', cfg: c(['keys'], { clefs: ['treble', 'bass'] }) },
  { id: 'acc', group: 'Keys and accidentals', name: 'Accidentals', sub: 'Sharps, flats, naturals', cfg: c(['accidentals'], { shape: 'measure' }) },
  { id: 'dblacc', group: 'Keys and accidentals', name: 'Double accidentals', sub: '𝄪 and 𝄫 in a key', cfg: c(['accidentals'], { shape: 'measure', doubles: true, key: 'any' }) },
  { id: 'scales', group: 'Scales', name: 'Major and minor scales', sub: 'Spot the changed note', cfg: c(['scales'], {}) },
  { id: 'modes', group: 'Scales', name: 'Modes and pentatonics', sub: 'Dorian, Lydian, blues colors', cfg: c(['scales'], { adaptive: false, clefs: ['treble', 'bass'] }) },
  { id: 'solfege', group: 'Scales', name: 'Solfege', sub: 'Do Re Mi in any key', cfg: c(['solfege'], { key: 'any' }) },
  { id: 'concert', group: 'Scales', name: 'Concert pitch', sub: 'What a transposing part sounds like', cfg: c(['concert'], {}) },
  { id: 'chords', group: 'Chords and lead sheets', name: 'Chords on the staff', sub: 'Triads to 7ths', cfg: c(['chords'], { clefs: ['treble', 'bass'] }) },
  { id: 'lead', group: 'Chords and lead sheets', name: 'Lead sheets', sub: 'Cmaj7, F♯m7♭5, G/B', cfg: c(['symbols7']) },
  { id: 'nash', group: 'Chords and lead sheets', name: 'Nashville numbers', sub: '1, 4, 5, 6m in any key', cfg: c(['nashville'], { key: 'any' }) },
  { id: 'inv', group: 'Chords and lead sheets', name: 'Inversions', sub: 'Root, 1st, 2nd, 3rd', cfg: c(['inversions'], { clefs: ['treble', 'bass'] }) },
  { id: 'roman', group: 'Chords and lead sheets', name: 'Roman numerals', sub: 'I IV V vi in any key', cfg: c(['roman'], { key: 'any' }) },
  { id: 'cad', group: 'Chords and lead sheets', name: 'Cadences', sub: 'How phrases end', cfg: c(['cadence'], { key: 'any' }) },
  { id: 'ear', group: 'Ear training', name: 'Intervals by ear', sub: 'Hear it, name it', cfg: c(['ear'], {}) },
  { id: 'earchord', group: 'Ear training', name: 'Chords by ear', sub: 'Major, minor, 7th and more', cfg: c(['earchord'], {}) },
  { id: 'melody', group: 'Ear training', name: 'Match the melody', sub: 'Pick the line you heard', cfg: c(['melody'], {}) },
  { id: 'gtab', group: 'TAB, neck and percussion', name: 'Guitar TAB', sub: 'Six strings, with rhythm', cfg: c(['tab'], { shape: 'measure' }) },
  { id: 'btab', group: 'TAB, neck and percussion', name: 'Bass TAB', sub: 'Four strings, with rhythm', cfg: c(['tab'], { shape: 'measure', instrument: 'bass', clefs: ['bass'] }) },
  { id: 'utab', group: 'TAB, neck and percussion', name: 'Ukulele TAB', sub: 'G C E A', cfg: c(['tab'], { shape: 'measure', instrument: 'ukulele' }) },
  { id: 'mtab', group: 'TAB, neck and percussion', name: 'Mandolin TAB', sub: 'G D A E', cfg: c(['tab'], { shape: 'measure', instrument: 'mandolin' }) },
  { id: 'jtab', group: 'TAB, neck and percussion', name: 'Banjo TAB', sub: 'Open G, five strings', cfg: c(['tab'], { shape: 'measure', instrument: 'banjo' }) },
  { id: 'neck', group: 'TAB, neck and percussion', name: 'Find it on the neck', sub: 'Staff note to fretboard', cfg: c(['fretboard'], {}) },
  { id: 'boxes', group: 'TAB, neck and percussion', name: 'Chord diagrams', sub: 'Name the shape', cfg: c(['chordbox'], {}) },
  { id: 'drums', group: 'TAB, neck and percussion', name: 'Drum notation', sub: 'Every piece of the kit', cfg: c(['drums']) },
  { id: 'rudiments', group: 'TAB, neck and percussion', name: 'Snare rudiments', sub: 'Read the sticking', cfg: c(['rudiments'], {}) },
  { id: 'valves', group: 'Brass and strings', name: 'Brass valves', sub: 'Trumpet, euphonium, tuba', cfg: c(['valves'], {}) },
  { id: 'slide', group: 'Brass and strings', name: 'Trombone slide', sub: 'Seven positions', cfg: c(['slide'], {}) },
  { id: 'bowed', group: 'Brass and strings', name: 'String and finger', sub: 'Violin, viola, cello', cfg: c(['bowed'], {}) },
  { id: 'bowing', group: 'Brass and strings', name: 'Bow markings', sub: 'Up, down, pizz., harmonics', cfg: c(['bowing'], {}) },
  { id: 'meter', group: 'Rhythm reading', name: 'Time signatures', sub: '4/4 to 7/8 by eye', cfg: c(['meter']) },
  { id: 'values', group: 'Rhythm reading', name: 'Note and rest values', sub: 'Dots included', cfg: c(['values']) },
  { id: 'dyn', group: 'Expression and navigation', name: 'Dynamics', sub: 'pp to ff, hairpins', cfg: c(['dynamics']) },
  { id: 'artic', group: 'Expression and navigation', name: 'Articulations', sub: 'Staccato, tenuto, accents', cfg: c(['articulation']) },
  { id: 'road', group: 'Expression and navigation', name: 'Roadmaps', sub: 'Repeats, D.S. al Coda', cfg: c(['roadmap', 'navigation']) },
  { id: 'orn', group: 'Expression and navigation', name: 'Ornaments', sub: 'Trills, turns, grace notes', cfg: c(['ornaments'], {}) },
  { id: 'tempo', group: 'Expression and navigation', name: 'Tempo words', sub: 'Largo to Presto', cfg: c(['tempo'], {}) },
  { id: 'terms', group: 'Expression and navigation', name: 'Italian terms', sub: 'dolce, subito, tacet', cfg: c(['terms'], {}) },
  { id: 'everything', group: 'Mixed bag', name: 'Everything at once', sub: 'Two dozen kinds of question, shuffled', cfg: c(['notes', 'intervals', 'keys', 'chords', 'symbols7', 'nashville', 'meter', 'values', 'dynamics', 'articulation', 'navigation', 'roadmap', 'scales', 'inversions', 'roman', 'cadence', 'enharm', 'solfege', 'ornaments', 'tempo', 'terms', 'drums', 'tab', 'chordbox'], { clefs: ['treble', 'bass'], range: 'all', key: 'any' }) },
];
/** Drills made for the player's instrument, shown first. */
export function presetsFor(i: Instrument): Preset[] {
  const group = `For your ${i.id === 'general' ? 'first weeks' : i.name.toLowerCase()}`, span = spanOf(i), out: Preset[] = [];
  const add = (id: string, name: string, sub: string, cfg: DrillCfg) => out.push({ id: `my-${id}`, group, name, sub, cfg: { ...cfg, ins: i.id } });
  if (i.drums) {
    add('kit', 'The whole kit', 'Every drum and cymbal', c(['drums'], { adaptive: false }));
    add('hands', 'Rudiments', 'Read the sticking', c(['rudiments']));
    add('count', 'Values and meters', 'Know the bar at a glance', c(['values', 'meter']));
    return out;
  }
  const base = { clefs: i.clefs, grand: i.grand, span };
  add('range', 'Notes in your range', `${i.low} to ${i.high}, growing as you learn`, c(['notes'], { ...base, range: 'all', grand: false }));
  add('phrase', 'Phrases in your range', 'Whole measures, any key', c(['notes'], { ...base, range: 'all', shape: 'measure', key: 'any' }));
  if (i.fretted) add('neck', 'Find it on the neck', 'Staff to fretboard', c(['fretboard'], { instrument: i.fretted }));
  if (i.fretted) add('tab', 'Your TAB', 'With rhythm', c(['tab'], { instrument: i.fretted, shape: 'measure' }));
  if (i.fretted && i.fretted in BOXES) add('boxes', 'Chord shapes', 'Name the diagram', c(['chordbox'], { instrument: i.fretted }));
  if (i.valves !== undefined) add('valves', 'Press the valves', 'Note to fingering', c(['valves']));
  if (i.slide) add('slide', 'Slide positions', 'Note to position', c(['slide'], { clefs: ['bass'] }));
  if (i.bowed) add('bowed', 'String and finger', 'First position', c(['bowed']));
  if ([2, 9, 7, 14, 21].includes(i.transpose)) add('concert', 'Your concert pitch', 'Written note to sound', c(['concert']));
  if (i.family === 'voice') add('sing', 'Sing from Do', 'Solfege in your clef', c(['solfege'], { clefs: i.clefs, key: 'any' }));
  return out;
}
export function findPreset(id: string, s: State): Preset | undefined {
  const i = instrumentOf(s.profile.instrument), p = presetsFor(i).find((x) => x.id === id) ?? PRESETS.find((x) => x.id === id);
  return p && { ...p, cfg: personalize(p.cfg, i) };
}
export function todayCfg(s: State): DrillCfg {
  const i = instrumentOf(s.profile.instrument), lv = s.profile.level, types = typesFor(i);
  return c(lv === 0 ? types.slice(0, 3) : types, { clefs: lv === 0 && !i.grand ? i.clefs.slice(0, 1) : i.clefs, span: spanOf(i), ins: i.id, instrument: i.fretted, range: lv === 0 ? 'staff' : 'all', key: lv === 2 ? 'any' : 0, shape: lv === 2 ? 'measure' : 'single', grand: i.grand && lv > 0, adaptive: lv < 2 });
}
/** A drill made only of the things the player misses most. */
export function weakSkills(s: State, limit = 12) {
  return Object.entries(s.items).filter(([, v]) => v.n >= 1 && mastery(v) < 0.65).sort((a, b) => mastery(a[1]) - mastery(b[1])).slice(0, limit).map(([id]) => id);
}
export function focusCfg(ids: string[]): DrillCfg | null {
  const map: Record<string, DrillType> = { n: 'notes', a: 'accidentals', i: 'intervals', iq: 'quality', k: 'keys', c: 'chords', nv: 'nashville', t: 'tab', d: 'drums', m: 'meter', v: 'values', rm: 'roadmap', fb: 'fretboard', bx: 'chordbox', vl: 'valves', sl: 'slide', bw: 'bowed', sc: 'scales', inv: 'inversions', rn: 'roman', cd: 'cadence', en: 'enharm', tr: 'concert', sf: 'solfege', er: 'ear', ec: 'earchord', ml: 'melody', ru: 'rudiments' };
  const types = new Set<DrillType>(), clefs = new Set<Clef>();
  let fretted: Fretted | undefined, ins: string | undefined;
  for (const id of ids) {
    const [k, a] = id.split(':');
    if (k === 's') { const g = SYMBOLS.find((x) => x.id === a)?.group; if (g) types.add(g); }
    else if (id === 'c:slash') types.add('symbols7');
    else if (map[k]) types.add(map[k]);
    if (k === 'n') clefs.add(a as Clef);
    if (k === 'w') types.add(TERMS.find((x) => x.id === a)?.kind ?? 'terms');
    if (k === 't' || k === 'fb' || k === 'bx') fretted = a as Fretted;
    if (k === 'vl') ins = { 0: 'trumpet', 14: 'euphonium', 26: 'tuba' }[a];
    if (k === 'bw') ins = a === 'violin' ? 'strings' : a;
  }
  if (!types.size) return null;
  return c([...types], { clefs: clefs.size ? [...clefs] : ['treble'], range: 'all', instrument: fretted, ins, focus: ids });
}
export const RHYTHM_PRESETS: { id: string; name: string; sub: string; group: string; cfg: RhythmCfg }[] = [
  { id: 'first', name: 'First beats', sub: 'Quarters and halves in 4/4', group: 'Start here', cfg: { meter: '4/4', tags: ['rests'], bpm: 70, bars: 2 } },
  { id: 'march', name: 'March', sub: 'Two in a bar', group: 'Start here', cfg: { meter: '2/4', tags: ['eighths'], bpm: 90, bars: 4 } },
  { id: 'eighths', name: 'Eighth notes', sub: 'Counting "1 & 2 &"', group: 'Start here', cfg: { meter: '4/4', tags: ['eighths', 'rests'], bpm: 76, bars: 2 } },
  { id: 'waltz', name: 'Waltz time', sub: 'Three in a bar', group: 'Start here', cfg: { meter: '3/4', tags: ['eighths'], bpm: 90, bars: 2 } },
  { id: 'dotted', name: 'Dotted rhythms', sub: 'Long, then short', group: 'Build vocabulary', cfg: { meter: '4/4', tags: ['dotted', 'eighths'], bpm: 76, bars: 2 } },
  { id: 'sixteen', name: '16th notes', sub: '"1 e & a"', group: 'Build vocabulary', cfg: { meter: '4/4', tags: ['sixteenths', 'eighths'], bpm: 66, bars: 2 } },
  { id: 'sync', name: 'Syncopation', sub: 'Play off the beat', group: 'Build vocabulary', cfg: { meter: '4/4', tags: ['syncopation', 'eighths'], bpm: 80, bars: 2 } },
  { id: 'sync16', name: 'Syncopated 16ths', sub: 'Funk at 90 BPM', group: 'Build vocabulary', cfg: { meter: '4/4', tags: ['syncopation', 'sixteenths'], bpm: 90, bars: 2 } },
  { id: 'trip', name: 'Triplets', sub: 'Three against the beat', group: 'Build vocabulary', cfg: { meter: '4/4', tags: ['triplets'], bpm: 72, bars: 2 } },
  { id: 'rests', name: 'Mind the gaps', sub: 'Offbeats and silence', group: 'Build vocabulary', cfg: { meter: '4/4', tags: ['rests', 'eighths', 'syncopation'], bpm: 84, bars: 2 } },
  { id: 'long', name: 'Four-bar phrase', sub: 'Keep your place', group: 'Build vocabulary', cfg: { meter: '4/4', tags: ['eighths', 'dotted', 'sixteenths'], bpm: 72, bars: 4 } },
  { id: 'sixeight', name: '6/8 groove', sub: 'Two big beats', group: 'Other meters', cfg: { meter: '6/8', tags: ['eighths', 'syncopation'], bpm: 60, bars: 2 } },
  { id: 'jig', name: 'Jig in 6/8', sub: 'Quick and even', group: 'Other meters', cfg: { meter: '6/8', tags: ['eighths'], bpm: 96, bars: 4 } },
  { id: 'nine', name: 'Slip jig in 9/8', sub: 'Three groups of three', group: 'Other meters', cfg: { meter: '9/8', tags: ['eighths'], bpm: 80, bars: 2 } },
  { id: 'blues', name: 'Slow blues in 12/8', sub: 'Four rolling beats', group: 'Other meters', cfg: { meter: '12/8', tags: ['eighths', 'syncopation'], bpm: 56, bars: 2 } },
  { id: 'five', name: 'Five', sub: '3 + 2 in 5/4', group: 'Other meters', cfg: { meter: '5/4', tags: ['eighths'], bpm: 90, bars: 2 } },
  { id: 'seven', name: 'Seven', sub: '2 + 2 + 3 in 7/8', group: 'Other meters', cfg: { meter: '7/8', tags: ['eighths'], bpm: 100, bars: 2 } },
  { id: 'swing', name: 'Swing', sub: 'Long and short eighths', group: 'Grooves of the world', cfg: { meter: '4/4', tags: [], bpm: 96, bars: 2, pattern: ['q', 'swing', 'q', 'swing'] } },
  { id: 'back', name: 'Backbeat', sub: 'Two and four', group: 'Grooves of the world', cfg: { meter: '4/4', tags: [], bpm: 92, bars: 2, pattern: ['back'] } },
  { id: 'charl', name: 'Charleston', sub: 'Jazz comping', group: 'Grooves of the world', cfg: { meter: '4/4', tags: [], bpm: 112, bars: 2, pattern: ['charl'] } },
  { id: 'tres', name: 'Tresillo', sub: '3 + 3 + 2', group: 'Grooves of the world', cfg: { meter: '4/4', tags: [], bpm: 100, bars: 2, pattern: ['tres'] } },
  { id: 'clave', name: 'Son clave', sub: 'Three side, two side', group: 'Grooves of the world', cfg: { meter: '4/4', tags: [], bpm: 100, bars: 2, pattern: ['tres', 'clave2'] } },
  { id: 'bossa', name: 'Bossa nova clave', sub: 'One hit later than son', group: 'Grooves of the world', cfg: { meter: '4/4', tags: [], bpm: 120, bars: 2, pattern: ['tres', 'bossa2'] } },
  { id: 'haba', name: 'Habanera', sub: 'Tango and Carmen', group: 'Grooves of the world', cfg: { meter: '2/4', tags: [], bpm: 66, bars: 4, pattern: ['haba'] } },
  { id: 'cinq', name: 'Cinquillo', sub: 'Five notes, two beats', group: 'Grooves of the world', cfg: { meter: '2/4', tags: [], bpm: 60, bars: 4, pattern: ['cinq'] } },
  { id: 'bell', name: '12/8 bell', sub: 'West African standard pattern', group: 'Grooves of the world', cfg: { meter: '12/8', tags: [], bpm: 72, bars: 2, pattern: ['bell'] } },
];
