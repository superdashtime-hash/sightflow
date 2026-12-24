import { useState } from 'react';
import ScoreView from '../components/ScoreView';
import { Btn, Logo, Segmented } from '../components/ui';
import { INSTRUMENTS } from '../music/presets';
import type { Score } from '../music/score';
import { parsePitch } from '../music/theory';
import { setState, type Instrument, type State } from '../store';
import { ImportBackup, TRANSPOSE } from './SettingsView';

const k = (s: string) => [parsePitch(s)];
const G = (...d: string[][]) => d.map((x, i) => ({ drum: x, dur: '8' as const, beam: i >> 1 }));
/** What each choice will have you reading. */
const PREVIEW: Record<Instrument, Score> = {
  piano: { clef: 'grand', measures: [{ notes: [{ keys: k('E4'), bass: k('C3'), dur: 'h' }, { keys: k('G4'), bass: k('E3'), dur: 'h' }] }] },
  guitar: { clef: 'guitar', measures: [{ notes: [{ tab: [{ s: 5, f: 3 }], dur: 'q' }, { tab: [{ s: 4, f: 2 }], dur: 'q' }, { tab: [{ s: 3, f: 0 }], dur: 'q' }, { tab: [{ s: 2, f: 1 }], dur: 'q' }] }] },
  voice: { clef: 'treble', measures: [{ notes: ['G4', 'A4', 'B4', 'D5'].map((x) => ({ keys: k(x), dur: 'q' })) }] },
  strings: { clef: 'alto', measures: [{ notes: ['C4', 'E4', 'G4', 'C5'].map((x) => ({ keys: k(x), dur: 'q' })) }] },
  drums: { clef: 'percussion', measures: [{ notes: G(['f/4', 'g/5/x2'], ['g/5/x2'], ['c/5', 'g/5/x2'], ['g/5/x2']) }] },
  winds: { clef: 'treble', key: -2, measures: [{ notes: ['Bb4', 'D5', 'F5', 'D5'].map((x) => ({ keys: k(x), dur: 'q' })) }] },
  general: { clef: 'treble', time: '4/4', measures: [{ notes: [{ keys: k('C5'), dur: 'q', chord: 'C' }, { keys: k('E5'), dur: 'q' }, { keys: k('G4'), dur: 'h', chord: 'G/B' }] }] },
};
export default function Onboarding() {
  const [ins, setIns] = useState<Instrument | null>(null), [step, setStep] = useState(0);
  const [level, setLevel] = useState<State['profile']['level']>(0), [transpose, setTranspose] = useState(0), [goal, setGoal] = useState(100);
  const finish = () => setState((s) => ({ ...s, profile: { onboarded: true, instrument: ins!, level }, settings: { ...s.settings, goal, transpose: ins === 'winds' ? transpose : ins === 'guitar' ? 12 : 0, input: ins === 'piano' ? 'piano' : 'names' } }));
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] safe-x">
      <div className="mb-6 flex items-center gap-2.5"><Logo /><b className="text-lg">SightFlow</b></div>
      {step === 0 ? <div className="rise flex flex-1 flex-col">
        <h1 className="text-4xl md:text-5xl">What do you play?</h1>
        <p className="mt-2 mb-5 text-mute">We'll set up the right clefs and lessons. You can change this later.</p>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" role="group" aria-label="Instrument">
          {INSTRUMENTS.map((i) => <button key={i.id} type="button" aria-pressed={ins === i.id} onClick={() => setIns(i.id)} className={`key min-h-18 px-3.5 py-3 text-left ${ins === i.id ? 'border-accent! bg-accent-soft!' : ''}`}><b className="block text-lg leading-tight">{i.name}</b><span className="text-sm text-mute">{i.note}</span></button>)}
        </div>
        <div className="my-5 grid min-h-36 flex-1 place-items-center">{ins ? <ScoreView key={ins} className="rise" score={PREVIEW[ins]} maxScale={1.5} /> : <ImportBackup simple />}</div>
        <Btn main disabled={!ins} className="sticky bottom-3 text-lg" onClick={() => setStep(1)}>Continue</Btn>
      </div> : <div className="rise flex flex-1 flex-col">
        <h1 className="text-4xl md:text-5xl">Where are you now?</h1>
        <div className="mt-6 grid gap-2.5">
          {([[0, 'I can\'t read music yet', 'Start with landmarks on one clef'], [1, 'I read slowly', 'Mix of notes, ledger lines and symbols'], [2, 'I read well and want speed', 'Whole measures in any key']] as const).map(([v, t, d]) => <button key={v} type="button" aria-pressed={level === v} onClick={() => setLevel(v)} className={`key px-4 py-3 text-left ${level === v ? 'border-accent! bg-accent-soft!' : ''}`}><b className="block text-lg">{t}</b><span className="text-mute">{d}</span></button>)}
        </div>
        {ins === 'winds' && <label className="mt-6 block font-bold">Your instrument<select className="field mt-2 block w-full font-normal" value={transpose} onChange={(e) => setTranspose(+e.target.value)}>{TRANSPOSE.map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}</select></label>}
        <p className="mt-6 mb-2 font-bold">Daily goal</p>
        <Segmented label="Daily goal" value={goal} onChange={setGoal} options={[{ v: 50, t: '3 min' }, { v: 100, t: '5 min' }, { v: 200, t: '10 min' }, { v: 400, t: '20 min' }]} />
        <div className="mt-auto flex gap-2.5 pt-8"><Btn onClick={() => setStep(0)}>Back</Btn><Btn main className="flex-1 text-lg" onClick={finish}>Start reading</Btn></div>
      </div>}
    </main>
  );
}
