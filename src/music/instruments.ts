import { dia, midi, parsePitch, type Clef, type Pitch } from './theory';

export type Family = 'keys' | 'frets' | 'strings' | 'voice' | 'wood' | 'brass' | 'perc' | 'general';
export const FAMILIES: { id: Family; name: string }[] = [
  { id: 'keys', name: 'Keyboard and harp' }, { id: 'frets', name: 'Guitar and fretted' }, { id: 'strings', name: 'Bowed strings' }, { id: 'voice', name: 'Voice' },
  { id: 'wood', name: 'Woodwind' }, { id: 'brass', name: 'Brass' }, { id: 'perc', name: 'Percussion' }, { id: 'general', name: 'No instrument' },
];
/** Instruments with TAB support. */
export type Fretted = 'guitar' | 'bass' | 'ukulele' | 'mandolin' | 'banjo';
export type Bowed = 'violin' | 'viola' | 'cello';
export interface Instrument {
  id: string; name: string; family: Family; clefs: Clef[]; grand?: boolean;
  /** Written range drills stay inside. */
  low: string; high: string;
  /** Written minus sounding pitch, in semitones. */
  transpose: number;
  fretted?: Fretted; bowed?: Bowed;
  /** Semitones from this instrument's written pitch to the trumpet valve chart. */
  valves?: number; slide?: boolean; drums?: boolean;
  lessons?: string[]; // instrument-specific lessons, shown early in the path
}
const I = (id: string, name: string, family: Family, clefs: Clef[], low: string, high: string, transpose = 0, x: Partial<Instrument> = {}): Instrument => ({ id, name, family, clefs, low, high, transpose, ...x });
const gr = { grand: true };
export const INSTRUMENTS: Instrument[] = [
  I('piano', 'Piano', 'keys', ['treble', 'bass'], 'A1', 'E6', 0, gr),
  I('organ', 'Organ or keyboard', 'keys', ['treble', 'bass'], 'C2', 'C6', 0, gr),
  I('accordion', 'Accordion', 'keys', ['treble', 'bass'], 'C2', 'E6', 0, gr),
  I('harp', 'Harp', 'keys', ['treble', 'bass'], 'A1', 'E6', 0, gr),
  I('guitar', 'Guitar', 'frets', ['treble'], 'E3', 'E6', 12, { fretted: 'guitar', lessons: ['tab', 'fretboard', 'boxes', 'lead'] }),
  I('bassguitar', 'Bass guitar', 'frets', ['bass'], 'E2', 'G4', 12, { fretted: 'bass', lessons: ['basstab', 'fretboard', 'roots', 'grooves'] }),
  I('ukulele', 'Ukulele', 'frets', ['treble'], 'C4', 'A5', 0, { fretted: 'ukulele', lessons: ['uketab', 'boxes', 'lead'] }),
  I('mandolin', 'Mandolin', 'frets', ['treble'], 'G3', 'E6', 0, { fretted: 'mandolin', lessons: ['mandotab', 'boxes', 'ledger'] }),
  I('banjo', 'Banjo (5-string)', 'frets', ['treble'], 'D4', 'E6', 12, { fretted: 'banjo', lessons: ['banjotab', 'lead'] }),
  I('strings', 'Violin', 'strings', ['treble'], 'G3', 'E6', 0, { bowed: 'violin', lessons: ['bowed', 'bowing', 'terms-strings'] }),
  I('viola', 'Viola', 'strings', ['alto'], 'C3', 'E5', 0, { bowed: 'viola', lessons: ['cclefs', 'bowed', 'bowing'] }),
  I('cello', 'Cello', 'strings', ['bass', 'tenor'], 'C2', 'G4', 0, { bowed: 'cello', lessons: ['cello', 'bowing', 'cclefs'] }),
  I('doublebass', 'Double bass', 'strings', ['bass'], 'E2', 'G4', 12, { lessons: ['roots', 'bowing', 'terms-strings'] }),
  I('voice', 'Soprano or alto', 'voice', ['treble'], 'G3', 'A5', 0, { lessons: ['solfege', 'earintervals', 'breath'] }),
  I('tenorvoice', 'Tenor', 'voice', ['treble'], 'B3', 'A5', 12, { lessons: ['octaveclef', 'solfege', 'earintervals'] }),
  I('bassvoice', 'Baritone or bass', 'voice', ['bass'], 'E2', 'F4', 0, { lessons: ['bass', 'solfege', 'earintervals'] }),
  I('winds', 'Flute', 'wood', ['treble'], 'C4', 'E6', 0, { lessons: ['breath', 'ledger', 'ornaments'] }),
  I('piccolo', 'Piccolo', 'wood', ['treble'], 'D4', 'E6', -12, { lessons: ['octaveclef', 'ledger', 'ornaments'] }),
  I('recorder', 'Recorder (soprano)', 'wood', ['treble'], 'C4', 'D6', -12, { lessons: ['breath', 'octaveclef', 'ornaments'] }),
  I('oboe', 'Oboe', 'wood', ['treble'], 'B3', 'E6', 0, { lessons: ['breath', 'ornaments', 'ledger'] }),
  I('clarinet', 'Clarinet', 'wood', ['treble'], 'E3', 'C6', 2, { lessons: ['transposing', 'ledger', 'breath'] }),
  I('bassclarinet', 'Bass clarinet', 'wood', ['treble'], 'E3', 'C6', 14, { lessons: ['transposing', 'ledger', 'breath'] }),
  I('bassoon', 'Bassoon', 'wood', ['bass', 'tenor'], 'B1', 'G4', 0, { lessons: ['bass', 'cclefs', 'breath'] }),
  I('sopsax', 'Soprano sax', 'wood', ['treble'], 'B3', 'E6', 2, { lessons: ['transposing', 'swing', 'lead'] }),
  I('altosax', 'Alto sax', 'wood', ['treble'], 'B3', 'E6', 9, { lessons: ['transposing', 'swing', 'lead'] }),
  I('tenorsax', 'Tenor sax', 'wood', ['treble'], 'B3', 'E6', 14, { lessons: ['transposing', 'swing', 'lead'] }),
  I('barisax', 'Baritone sax', 'wood', ['treble'], 'B3', 'E6', 21, { lessons: ['transposing', 'swing', 'lead'] }),
  I('trumpet', 'Trumpet or cornet', 'brass', ['treble'], 'G3', 'C6', 2, { valves: 0, lessons: ['valves', 'transposing', 'breath'] }),
  I('flugelhorn', 'Flugelhorn', 'brass', ['treble'], 'G3', 'C6', 2, { valves: 0, lessons: ['valves', 'transposing', 'swing'] }),
  I('horn', 'French horn', 'brass', ['treble'], 'G3', 'A5', 7, { lessons: ['transposing', 'breath', 'earintervals'] }),
  I('trombone', 'Trombone', 'brass', ['bass', 'tenor'], 'E2', 'F4', 0, { slide: true, lessons: ['slide', 'bass', 'cclefs'] }),
  I('euphonium', 'Euphonium', 'brass', ['bass'], 'E2', 'F4', 0, { valves: 14, lessons: ['valves', 'bass', 'breath'] }),
  I('tuba', 'Tuba', 'brass', ['bass'], 'F1', 'F3', 0, { valves: 26, lessons: ['valves', 'bass', 'ledger'] }),
  I('drums', 'Drum set', 'perc', ['treble'], 'C4', 'G5', 0, { drums: true, lessons: ['drums', 'fills', 'rudiments', 'grooves'] }),
  I('snare', 'Snare or marching', 'perc', ['treble'], 'C4', 'G5', 0, { drums: true, lessons: ['drums', 'rudiments', 'sync'] }),
  I('mallets', 'Xylophone or glockenspiel', 'perc', ['treble'], 'F4', 'E6', -12, { lessons: ['ledger', 'rudiments', 'keysig'] }),
  I('marimba', 'Marimba or vibraphone', 'perc', ['treble', 'bass'], 'A2', 'E6', 0, { grand: true, lessons: ['grand', 'rudiments', 'triads'] }),
  I('general', 'Just learning to read', 'general', ['treble', 'bass'], 'C2', 'C6'),
];
export const instrumentOf = (id: string) => INSTRUMENTS.find((x) => x.id === id) ?? INSTRUMENTS[INSTRUMENTS.length - 1];
export const spanOf = (i: Instrument): [number, number] => [dia(parsePitch(i.low)), dia(parsePitch(i.high))];
/** Saves from version 1.0 stored only "Brass / Woodwind"; the transposition says which one it was. */
export const windsFrom = (transpose: number) => ({ 2: 'trumpet', 14: 'tenorsax', 9: 'altosax', 21: 'barisax', 7: 'horn', [-12]: 'piccolo' } as Record<number, string>)[transpose] ?? 'winds';

// ---- Brass fingerings ----------------------------------------------------
/** Standard three-valve fingerings from written F#3 up to C6 for treble-clef B-flat instruments. */
const VALVES = ['123', '13', '23', '12', '1', '2', '0', '123', '13', '23', '12', '1', '2', '0', '23', '12', '1', '2', '0', '12', '1', '2', '0', '1', '2', '0', '23', '12', '1', '2', '0'];
export function valvesFor(p: Pitch, offset: number): string | null { return VALVES[midi(p) + offset - 54] ?? null; }
const SLIDE = [7, 6, 5, 4, 3, 2, 1, 7, 6, 5, 4, 3, 2, 1, 5, 4, 3, 2, 1, 4, 3, 2, 1, 3, 2, 1];
export function slideFor(p: Pitch): number | null { return SLIDE[midi(p) - 40] ?? null; }

// ---- Bowed strings, first position ----------------------------------------
export const BOWED: Record<Bowed, { clef: Clef; strings: string[] }> = {
  violin: { clef: 'treble', strings: ['G3', 'D4', 'A4', 'E5'] }, viola: { clef: 'alto', strings: ['C3', 'G3', 'D4', 'A4'] }, cello: { clef: 'bass', strings: ['C2', 'G2', 'D3', 'A3'] },
};
/** Natural notes only. Violin and viola fingers follow letter names; cello fingers follow half steps. */
export function bowedFinger(ins: Bowed, d: number): { string: string; finger: number } | null {
  const { strings } = BOWED[ins];
  for (let i = strings.length - 1; i >= 0; i--) {
    const open = parsePitch(strings[i]), steps = d - dia(open);
    if (steps < 0) continue;
    if (steps > 3) return null;
    if (ins !== 'cello') return { string: strings[i][0], finger: steps };
    const p = parsePitch('CDEFGAB'[((d % 7) + 7) % 7] + Math.floor(d / 7)), f = [0, 0, 1, 2, 3, 4][midi(p) - midi(open)];
    return f === undefined ? null : { string: strings[i][0], finger: f };
  }
  return null;
}

// ---- Chord diagrams --------------------------------------------------------
/** Frets from the lowest line to the highest; x = do not play. */
export const BOXES: Record<'guitar' | 'ukulele' | 'mandolin', Record<string, string>> = {
  guitar: { Em: '022000', E: '022100', Am: 'x02210', A: 'x02220', D: 'xx0232', Dm: 'xx0231', G: '320003', C: 'x32010', F: '133211', Bm: 'x24432', G7: '320001', C7: 'x32310', D7: 'xx0212', A7: 'x02020', E7: '020100', B7: 'x21202', Cmaj7: 'x32000', Fmaj7: 'xx3210' },
  ukulele: { C: '0003', Am: '2000', F: '2010', G: '0232', Dm: '2210', A: '2100', D: '2220', Em: '0432', G7: '0212', C7: '0001', A7: '0100', E7: '1202', D7: '2223', Bb: '3211' },
  mandolin: { G: '0023', D: '2002', C: '0230', Am: '2230', Em: '0220', A: '2245' },
};
