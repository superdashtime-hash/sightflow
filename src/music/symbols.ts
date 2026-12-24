import { parsePitch } from './theory';
import type { Score, SMeasure, SNote } from './score';

const seq = (names: string[], extra: Partial<SNote> = {}): SNote[] => names.map((k) => ({ keys: [parsePitch(k)], dur: 'q', ...extra }));
const four = (extra: Partial<SNote> = {}) => seq(['G4', 'A4', 'B4', 'C5'], extra);
const S = (...measures: SMeasure[]): Score => ({ clef: 'treble', measures });
const first = (x: Partial<SNote>) => { const n = four(); n[0] = { ...n[0], ...x }; return n; };

export interface SymbolItem { id: string; group: 'dynamics' | 'articulation' | 'navigation'; name: string; meaning: string; score: Score }
const dyn = (id: string, name: string, meaning: string): SymbolItem =>
  ({ id, group: 'dynamics', name, meaning, score: S({ notes: first({ dyn: id }) }) });
const art = (id: string, code: string, name: string, meaning: string): SymbolItem =>
  ({ id, group: 'articulation', name, meaning, score: S({ notes: four({ artic: code }) }) });
const nav = (id: string, name: string, meaning: string, ...m: SMeasure[]): SymbolItem =>
  ({ id, group: 'navigation', name, meaning, score: S(...m) });

export const SYMBOLS: SymbolItem[] = [
  dyn('p', 'Piano', 'soft'),
  dyn('f', 'Forte', 'loud'),
  dyn('mf', 'Mezzo forte', 'medium loud'),
  dyn('mp', 'Mezzo piano', 'medium soft'),
  art('stacc', 'a.', 'Staccato', 'short and detached'),
  art('accent', 'a>', 'Accent', 'attack the note harder'),
  nav('repeat', 'Repeat signs', 'play the section between them again', { notes: four(), begRepeat: true, endRepeat: true }),
  { id: 'cresc', group: 'dynamics', name: 'Crescendo', meaning: 'gradually get louder', score: S({ notes: four(), hairpin: 'cresc' }) },
  { id: 'dim', group: 'dynamics', name: 'Diminuendo', meaning: 'gradually get softer', score: S({ notes: four(), hairpin: 'dim' }) },
  dyn('ff', 'Fortissimo', 'very loud'),
  dyn('pp', 'Pianissimo', 'very soft'),
  art('tenuto', 'a-', 'Tenuto', 'hold for full value, with a slight lean'),
  { id: 'fermata', group: 'articulation', name: 'Fermata', meaning: 'hold longer than written', score: S({ notes: [...seq(['G4', 'A4']), { ...seq(['B4'], { dur: 'h', artic: 'a@a' })[0] }], final: true }) },
  { id: 'slur', group: 'articulation', name: 'Slur', meaning: 'connect different pitches smoothly', score: S({ notes: four().map((n, i) => (i === 0 ? { ...n, slurNext: true } : n)) }) },
  { id: 'tie', group: 'articulation', name: 'Tie', meaning: 'hold one pitch for both note values', score: S({ notes: [{ keys: [parsePitch('B4')], dur: 'h', slurNext: true }, { keys: [parsePitch('B4')], dur: 'h' }] }) },
  art('marcato', 'a^', 'Marcato', 'strongly marked, heavier than an accent'),
  dyn('sfz', 'Sforzando', 'a sudden, forced accent'),
  nav('volta', '1st and 2nd endings', 'swap the first ending for the second on the repeat', { notes: four(), endRepeat: true, volta: '1.' }, { notes: four(), volta: '2.' }),
  nav('dc', 'D.C. al Fine', 'go back to the beginning and stop at Fine', { notes: four(), text: 'Fine' }, { notes: four(), text: 'D.C. al Fine' }),
  nav('ds', 'D.S. al Coda', 'go back to the segno, then jump to the coda', { notes: four(), text: 'D.S. al Coda' }),
  nav('segno', 'Segno', 'the place a D.S. sends you back to', { notes: four(), sign: 'segno' }),
  nav('coda', 'Coda', 'the closing section you jump to', { notes: four(), sign: 'coda' }),
];

/** Roadmaps: bars are labelled, the player works out the order they sound in. */
const bar = (label: string, x: Partial<SMeasure> = {}): SMeasure => ({ notes: [{ keys: [parsePitch('B4')], dur: 'w', rest: true }], label, ...x });
export interface Roadmap { id: string; title: string; score: Score; order: string; wrong: string[]; why: string }
export const ROADMAPS: Roadmap[] = [
  { id: 'rep', title: 'Simple repeat', score: S(bar('A', { begRepeat: true }), bar('B', { endRepeat: true }), bar('C')), order: 'A B A B C', wrong: ['A B C', 'A B B C', 'A A B B C'], why: 'Everything between the repeat signs is played twice, then you go on.' },
  { id: 'mid', title: 'Repeat part of a line', score: S(bar('A'), bar('B', { begRepeat: true }), bar('C', { endRepeat: true }), bar('D')), order: 'A B C B C D', wrong: ['A B C A B C D', 'A B C D', 'A B C C D'], why: 'The backwards repeat only returns to the matching forward repeat, not to the start.' },
  { id: 'nostart', title: 'Repeat with no opening sign', score: S(bar('A'), bar('B', { endRepeat: true }), bar('C')), order: 'A B A B C', wrong: ['A B B C', 'A B C', 'A B C A B C'], why: 'With no forward repeat sign, go back to the beginning.' },
  { id: 'endings', title: '1st and 2nd endings', score: S(bar('A', { begRepeat: true }), bar('B', { volta: '1.', endRepeat: true }), bar('C', { volta: '2.' }), bar('D')), order: 'A B A C D', wrong: ['A B C D', 'A B A B C D', 'A B A D'], why: 'On the second pass, skip the 1st ending and jump straight to the 2nd.' },
  { id: 'dcfine', title: 'D.C. al Fine', score: S(bar('A'), bar('B', { text: 'Fine' }), bar('C'), bar('D', { text: 'D.C. al Fine' })), order: 'A B C D A B', wrong: ['A B C D', 'A B', 'A B C D A B C D'], why: 'D.C. (da capo) returns to the beginning; stop at Fine.' },
  { id: 'dsfine', title: 'D.S. al Fine', score: S(bar('A'), bar('B', { sign: 'segno' }), bar('C', { text: 'Fine' }), bar('D', { text: 'D.S. al Fine' })), order: 'A B C D B C', wrong: ['A B C D A B C', 'A B C D', 'A B C B C D'], why: 'D.S. (dal segno) returns to the sign over B; stop at Fine.' },
  { id: 'dscoda', title: 'D.S. al Coda', score: S(bar('A', { sign: 'segno' }), bar('B', { text: 'To Coda' }), bar('C', { text: 'D.S. al Coda' }), bar('D', { sign: 'coda' })), order: 'A B C A B D', wrong: ['A B C D', 'A B C A B C D', 'A B D'], why: 'Go back to the sign, play as far as "To Coda", then jump to the coda.' },
];

export const DRUMS: { id: string; name: string; key: string; tip: string }[] = [
  { id: 'kick', name: 'Bass drum', key: 'f/4', tip: 'bottom space, played with the foot' },
  { id: 'snare', name: 'Snare', key: 'c/5', tip: 'third space, the backbeat' },
  { id: 'hat', name: 'Closed hi-hat', key: 'g/5/x2', tip: 'x-head sitting on top of the staff' },
  { id: 'crash', name: 'Crash cymbal', key: 'a/5/x2', tip: 'x-head on the ledger line above the staff' },
  { id: 'ride', name: 'Ride cymbal', key: 'f/5/x2', tip: 'x-head on the top line' },
  { id: 'floor', name: 'Floor tom', key: 'a/4', tip: 'second space' },
  { id: 'high', name: 'High tom', key: 'e/5', tip: 'top space' },
  { id: 'mid', name: 'Mid tom', key: 'd/5', tip: 'fourth line' },
  { id: 'pedal', name: 'Hi-hat pedal', key: 'd/4/x2', tip: 'x-head hanging below the staff, played with the foot' },
  { id: 'stick', name: 'Cross-stick', key: 'c/5/x2', tip: 'x-head in the snare space' },
];
