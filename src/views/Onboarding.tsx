import { useState } from 'react';
import InstrumentPicker, { describeInstrument, previewOf } from '../components/InstrumentPicker';
import ScoreView from '../components/ScoreView';
import { Btn, Logo, Segmented } from '../components/ui';
import { instrumentOf } from '../music/instruments';
import { setState, type State } from '../store';
import { ImportBackup } from './SettingsView';

export default function Onboarding() {
  const [ins, setIns] = useState<string | null>(null), [step, setStep] = useState(0);
  const [level, setLevel] = useState<State['profile']['level']>(0), [goal, setGoal] = useState(100);
  const i = ins ? instrumentOf(ins) : null;
  const finish = () => setState((s) => ({ ...s, profile: { onboarded: true, instrument: ins!, level }, settings: { ...s.settings, goal, transpose: i!.transpose, input: i!.family === 'keys' ? 'piano' : 'names' } }));
  return (
    <main className="mx-auto flex min-h-dvh max-w-3xl flex-col pt-8 pb-[max(1.25rem,env(safe-area-inset-bottom))] safe-x short:pt-3">
      <div className="mb-6 flex items-center gap-2.5 short:mb-2"><Logo /><b className="text-lg">SightFlow</b></div>
      {step === 0 ? <div className="rise flex flex-1 flex-col">
        <h1 className="text-4xl md:text-5xl">What do you play?</h1>
        <p className="mt-2 mb-5 text-mute">We'll set up the right clefs, range, fingerings and lessons. You can change this later.</p>
        <InstrumentPicker value={ins} onChange={setIns} />
        <div className="my-5 grid min-h-36 flex-1 place-items-center">{i ? <div key={ins} className="ink-in w-full text-center"><ScoreView score={previewOf(i)} maxScale={1.5} /><p className="mt-1 text-mute">{describeInstrument(i)}</p></div> : <ImportBackup simple />}</div>
        <Btn main disabled={!ins} className="sticky bottom-3 z-10 text-lg" onClick={() => setStep(1)}>Continue</Btn>
      </div> : <div className="rise flex flex-1 flex-col">
        <h1 className="text-4xl md:text-5xl">Where are you now?</h1>
        <div className="mt-6 grid gap-2.5">
          {([[0, 'I can\'t read music yet', 'Start with landmarks on one clef'], [1, 'I read slowly', 'Mix of notes, ledger lines and symbols'], [2, 'I read well and want speed', 'Whole measures in any key']] as const).map(([v, t, d]) => <button key={v} type="button" aria-pressed={level === v} onClick={() => setLevel(v)} className={`key px-4 py-3 text-left ${level === v ? 'border-accent! bg-accent-soft!' : ''}`}><b className="block text-lg">{t}</b><span className="text-mute">{d}</span></button>)}
        </div>
        <p className="mt-6 mb-2 font-bold">Daily goal</p>
        <Segmented label="Daily goal" value={goal} onChange={setGoal} options={[{ v: 50, t: '3 min' }, { v: 100, t: '5 min' }, { v: 200, t: '10 min' }, { v: 400, t: '20 min' }]} />
        <div className="mt-auto flex gap-2.5 pt-8"><Btn onClick={() => setStep(0)}>Back</Btn><Btn main className="flex-1 text-lg" onClick={finish}>Start reading</Btn></div>
      </div>}
    </main>
  );
}
