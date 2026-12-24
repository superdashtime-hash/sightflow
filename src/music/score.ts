import type { Clef, Pitch } from './theory';

export type Dur = 'w' | 'h' | 'q' | '8' | '16';
/** One rhythmic column. On a grand staff `keys` is the upper staff and `bass` the lower. */
export interface SNote {
  keys?: Pitch[];
  bass?: Pitch[];
  drum?: string[]; // vexflow percussion keys, e.g. "g/5/x2"
  tab?: { s: number; f: number }[];
  dur: Dur;
  dots?: number;
  rest?: boolean;
  trip?: boolean;
  beam?: number; // notes in a measure sharing a number are beamed / tripleted together
  color?: string;
  bassColor?: string;
  chord?: string;
  artic?: string; // vexflow articulation code
  dyn?: string; // letters from p m f s z
  slurNext?: boolean;
  orn?: string; // vexflow ornament code
  grace?: Pitch; // small note before this one
  graceSlash?: boolean;
  trem?: number;
  arp?: boolean;
  lab?: string; // small caption under the staff
}
export interface SMeasure {
  notes: SNote[];
  begRepeat?: boolean;
  endRepeat?: boolean;
  volta?: string;
  sign?: 'segno' | 'coda';
  text?: string; // right-aligned instruction, e.g. "D.S. al Coda"
  hairpin?: 'cresc' | 'dim';
  label?: string;
  ottava?: boolean;
  pedal?: boolean;
  final?: boolean;
}
export interface Score {
  clef: Clef | 'grand' | 'percussion' | 'rhythm' | 'guitar' | 'bass4' | 'tab5';
  key?: number;
  time?: string;
  measures: SMeasure[];
  description?: string; // accessible text that does not reveal the answer
}
export interface Target { m: number; n: number; staff?: 'bass' }

export function paint(score: Score, marks: { t: Target; color: string }[]): Score {
  if (!marks.length) return score;
  const measures = score.measures.map((m) => ({ ...m, notes: m.notes.map((n) => ({ ...n })) }));
  for (const { t, color } of marks) {
    const n = measures[t.m]?.notes[t.n];
    if (n) n[t.staff === 'bass' ? 'bassColor' : 'color'] = color;
  }
  return { ...score, measures };
}
