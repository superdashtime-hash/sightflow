import type { MidiState } from '../audio/midi';
import type { Clef } from '../music/theory';
import { updateSettings, useStore, type InputMode } from '../store';
import { MicPad, MidiPad, NamePad, Piano } from './AnswerPads';
import { Segmented } from './ui';

/** Every way of naming a pitch, behind one switch. */
export default function PitchPad({ clef, accidentals, doubles = false, disabled, lit, midi, onAnswer, heard }: {
  clef: Clef; accidentals: boolean; doubles?: boolean; disabled: boolean; lit?: Record<number, string>; midi: MidiState;
  onAnswer: (g: { midi: number } | { l: number; a: number }) => void; heard: (midi: number) => void;
}) {
  const input = useStore((s) => s.settings.input);
  return (
    <div className="grid gap-3 short:gap-2">
      <div className="mx-auto w-full max-w-md">
        <Segmented<InputMode> label="Answer with" value={input} onChange={(v) => updateSettings({ input: v })} options={[{ v: 'names', t: 'Names' }, { v: 'piano', t: 'Piano' }, { v: 'mic', t: 'Mic' }, { v: 'midi', t: 'MIDI' }]} />
      </div>
      {input === 'names' && <NamePad accidentals={accidentals} doubles={doubles} disabled={disabled} onAnswer={onAnswer} />}
      {input === 'piano' && <Piano clef={clef} disabled={disabled} onAnswer={(m) => onAnswer({ midi: m })} lit={lit} />}
      {input === 'mic' && <MicPad onAnswer={heard} />}
      {input === 'midi' && <MidiPad midi={midi} />}
    </div>
  );
}
