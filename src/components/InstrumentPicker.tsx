import { useState } from 'react';
import { FAMILIES, INSTRUMENTS, instrumentOf, type Family, type Instrument } from '../music/instruments';
import type { Score, SNote } from '../music/score';
import { CLEF_BOTTOM, CLEF_NAME, fromDia } from '../music/theory';
import { setState } from '../store';
import { Icon } from './ui';

const G = (...d: string[][]): SNote[] => d.map((x, i) => ({ drum: x, dur: '8', beam: i >> 1 }));
const line = (b: number, dur: SNote['dur'] = 'q'): SNote[] => [2, 4, 6, 4].map((d) => ({ keys: [fromDia(b + d)], dur }));
/** What this instrument's music looks like. */
export function previewOf(i: Instrument): Score {
  if (i.drums) return { clef: 'percussion', measures: [{ notes: G(['f/4', 'g/5/x2'], ['g/5/x2'], ['c/5', 'g/5/x2'], ['g/5/x2']) }] };
  if (i.grand) return { clef: 'grand', measures: [{ notes: [[30, 21], [32, 23]].map(([a, b]) => ({ keys: [fromDia(a)], bass: [fromDia(b)], dur: 'h' })) }] };
  if (i.fretted) return { clef: i.fretted === 'guitar' ? 'guitar' : i.fretted === 'banjo' ? 'tab5' : 'bass4', measures: [{ notes: [[4, 2], [3, 0], [2, 1], [1, 0]].map(([s, f]) => ({ tab: [{ s, f }], dur: 'q' })) }] };
  if (i.id === 'general') return { clef: 'treble', time: '4/4', measures: [{ notes: line(CLEF_BOTTOM.treble).map((n, k) => (k ? n : { ...n, chord: 'G' })) }] };
  return { clef: i.clefs[0], key: i.transpose === 2 || i.family === 'brass' ? -2 : 0, measures: [{ notes: line(CLEF_BOTTOM[i.clefs[0]]) }] };
}
/** Change instrument and everything that follows from it. */
export const chooseInstrument = (id: string) => { const i = instrumentOf(id); setState((s) => ({ ...s, profile: { ...s.profile, instrument: i.id }, settings: { ...s.settings, transpose: i.transpose } })); };
export const describeInstrument = (i: Instrument) => i.drums ? 'Percussion staff' : [i.grand ? 'Grand staff' : i.clefs.map((c) => CLEF_NAME[c]).join(' and ') + (i.clefs.length > 1 ? ' clefs' : ' clef'), i.fretted && 'TAB'].filter(Boolean).join(', ');

export default function InstrumentPicker({ value, onChange }: { value: string | null; onChange: (id: string) => void }) {
  const [fam, setFam] = useState<Family | null>(value ? instrumentOf(value).family : null);
  const list = INSTRUMENTS.filter((i) => i.family === fam);
  const cls = (on: boolean) => (on ? 'border-accent! bg-accent-soft!' : '');
  return (
    <div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4" role="group" aria-label="Instrument family">
        {FAMILIES.map((f) => <button key={f.id} type="button" aria-pressed={fam === f.id} onClick={() => { setFam(f.id); const only = INSTRUMENTS.filter((i) => i.family === f.id); if (only.length === 1) onChange(only[0].id); }} className={`key flex min-h-16 items-center gap-2.5 px-3 py-2 text-left leading-tight font-semibold ${cls(fam === f.id)}`}>
          <span className="shrink-0 text-accent"><Icon name={f.id} size={26} /></span>{f.name}</button>)}
      </div>
      {list.length > 1 && <div key={fam} className="stagger mt-4 flex flex-wrap gap-2" role="group" aria-label="Instrument">
        {list.map((i) => <button key={i.id} type="button" aria-pressed={value === i.id} onClick={() => onChange(i.id)} className={`min-h-11 rounded-xl border px-3.5 font-semibold ${value === i.id ? 'border-accent bg-accent text-on-accent' : 'border-edge bg-card'}`}>{i.name}</button>)}
      </div>}
    </div>
  );
}
