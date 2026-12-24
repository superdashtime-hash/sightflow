import { useRef, useState, type ReactNode } from 'react';
import { midiSupported, useMidi } from '../audio/midi';
import { playNotes } from '../audio/synth';
import InstallApp from '../components/InstallApp';
import { Btn, Page, Segmented } from '../components/ui';
import InstrumentPicker, { chooseInstrument, describeInstrument } from '../components/InstrumentPicker';
import { instrumentOf } from '../music/instruments';
import { midiName } from '../music/theory';
import { DEFAULTS, dayKey, getState, merge, sanitize, setState, updateSettings, useStore, type State } from '../store';

const Section = ({ title, children }: { title: string; children: ReactNode }) => <section className="card mb-5 p-5"><h2 className="mb-4 text-2xl">{title}</h2><div className="grid gap-5">{children}</div></section>;
const Row = ({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) => <div className="grid items-center gap-2 sm:grid-cols-[1fr_minmax(0,18rem)] sm:gap-6"><div><b>{label}</b>{hint && <p className="text-sm text-mute">{hint}</p>}</div>{children}</div>;
export const TRANSPOSE = [
  { v: 0, t: 'Concert pitch (flute, trombone, voice…)' }, { v: 2, t: 'B♭ instrument (trumpet, clarinet)' }, { v: 14, t: 'B♭, an octave down (tenor sax)' },
  { v: 9, t: 'E♭ instrument (alto sax)' }, { v: 21, t: 'E♭, an octave down (baritone sax)' }, { v: 7, t: 'F instrument (French horn)' }, { v: 12, t: 'Sounds an octave lower (guitar, bass)' }, { v: -12, t: 'Sounds an octave higher (piccolo)' },
];

export function ImportBackup({ onDone, simple }: { onDone?: () => void; simple?: boolean }) {
  const file = useRef<HTMLInputElement>(null);
  const [msg, setMsg] = useState<{ t: string; bad?: boolean } | null>(null), [pending, setPending] = useState<State | null>(null);
  const apply = (s: State, how: 'merge' | 'replace') => { setState((a) => (how === 'merge' ? merge(a, s) : s)); setPending(null); setMsg({ t: how === 'merge' ? 'Backup combined with this device.' : 'Backup restored.' }); onDone?.(); };
  const read = async (f?: File) => {
    if (!f) return;
    try { const s = sanitize(JSON.parse(await f.text())); if (simple) apply(s, 'replace'); else { setPending(s); setMsg(null); } }
    catch (e) { setPending(null); setMsg({ t: e instanceof SyntaxError ? 'That file is not valid JSON. Choose a file exported from SightFlow.' : (e as Error).message, bad: true }); }
    if (file.current) file.current.value = '';
  };
  return (
    <div>
      <input ref={file} type="file" accept="application/json,.json" className="hidden" onChange={(e) => void read(e.target.files?.[0])} />
      <Btn onClick={() => file.current?.click()}>Import backup</Btn>
      {pending && <div className="mt-3 rounded-xl bg-accent-soft p-3"><p className="mb-2">This backup has {Object.keys(pending.items).length} tracked skills over {Object.keys(pending.days).length} days.</p><div className="flex flex-wrap gap-2"><Btn main onClick={() => apply(pending, 'merge')}>Combine with this device</Btn><Btn onClick={() => apply(pending, 'replace')}>Replace this device</Btn><Btn onClick={() => setPending(null)}>Cancel</Btn></div></div>}
      {msg && <p role="status" className={`mt-2 text-sm font-semibold ${msg.bad ? 'text-bad' : 'text-ok'}`}>{msg.t}</p>}
    </div>
  );
}
const exportBackup = () => {
  const url = URL.createObjectURL(new Blob([JSON.stringify(getState(), null, 2)], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = `sightflow-${dayKey()}.json`; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
};

export default function SettingsView() {
  const s = useStore((x) => x.settings), p = useStore((x) => x.profile);
  const [midiOn, setMidiOn] = useState(s.input === 'midi'), [last, setLast] = useState('');
  const midi = useMidi(midiOn, s.midiId, (m) => { setLast(`Received ${midiName(m)}${Math.floor(m / 12) - 1}`); playNotes([m], false, false); });
  return (
    <Page title="Settings">
      <div className="mx-auto max-w-3xl">
      <Section title="You">
        <details className="group"><summary className="flex min-h-12 cursor-pointer items-center justify-between gap-3"><span><b className="block">{instrumentOf(p.instrument).name}</b><span className="text-sm text-mute">{describeInstrument(instrumentOf(p.instrument))}. Sets your clefs, range, fingerings and lesson path.</span></span><span className="font-semibold text-accent group-open:hidden">Change</span></summary><div className="pt-3"><InstrumentPicker value={p.instrument} onChange={chooseInstrument} /></div></details>
        <Row label="Level"><Segmented label="Level" value={p.level} onChange={(level) => setState((x) => ({ ...x, profile: { ...x.profile, level } }))} options={[{ v: 0, t: 'New' }, { v: 1, t: 'Some' }, { v: 2, t: 'Advancing' }]} /></Row>
        <Row label="Daily goal"><Segmented label="Daily goal" value={s.goal} onChange={(goal) => updateSettings({ goal })} options={[50, 100, 200, 400].map((v) => ({ v, t: `${v} XP` }))} /></Row>
      </Section>
      <Section title="Look and sound">
        <Row label="Theme"><Segmented label="Theme" value={s.theme} onChange={(theme) => updateSettings({ theme })} options={[{ v: 'system', t: 'System' }, { v: 'light', t: 'Light' }, { v: 'dark', t: 'Dark' }]} /></Row>
        <Row label="Sound"><Segmented label="Sound" value={s.sound ? 'on' : 'off'} onChange={(v) => updateSettings({ sound: v === 'on' })} options={[{ v: 'on', t: 'On' }, { v: 'off', t: 'Off' }]} /></Row>
        <Row label="Volume"><input aria-label="Volume" type="range" min={0} max={1} step={0.05} value={s.volume} onChange={(e) => updateSettings({ volume: +e.target.value })} onPointerUp={() => playNotes([67])} className="h-11 w-full accent-[var(--accent)]" /></Row>
        <Row label="Tap timing offset" hint="Raise it if your taps always register late"><div className="flex items-center gap-3"><input aria-label="Tap timing offset" type="range" min={-200} max={300} step={5} value={s.latency} onChange={(e) => updateSettings({ latency: +e.target.value })} className="h-11 flex-1 accent-[var(--accent)]" /><span className="w-16 text-right tabular-nums">{s.latency} ms</span></div></Row>
      </Section>
      <Section title="Answering with an instrument">
        <Row label="My instrument sounds in" hint="So a written C counts as C on a transposing instrument"><select aria-label="Transposition" className="field w-full" value={s.transpose} onChange={(e) => updateSettings({ transpose: +e.target.value })}>{TRANSPOSE.map((t) => <option key={t.v} value={t.v}>{t.t}</option>)}</select></Row>
        <Row label="Octave must match" hint="Off: any C counts as C"><Segmented label="Octave must match" value={s.strictOctave ? 'on' : 'off'} onChange={(v) => updateSettings({ strictOctave: v === 'on' })} options={[{ v: 'off', t: 'Off' }, { v: 'on', t: 'On' }]} /></Row>
        <Row label="MIDI keyboard" hint={!midiSupported() ? 'Not available in this browser. Safari and iPhone or iPad browsers do not support it; use the microphone instead.' : midi.status === 'denied' ? 'Blocked. Allow MIDI in your browser\'s site settings.' : last || 'USB or Bluetooth. Play a key to test it.'}>
          {!midiSupported() ? <span className="text-mute">Unavailable</span> : !midiOn || midi.status === 'denied' ? <Btn onClick={() => setMidiOn(true)}>Connect</Btn>
            : <select aria-label="MIDI device" className="field w-full" value={midi.devices.some((d) => d.id === s.midiId) ? s.midiId : 'all'} onChange={(e) => updateSettings({ midiId: e.target.value })}><option value="all">{midi.devices.length ? 'All devices' : 'No device found yet'}</option>{midi.devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>}
        </Row>
      </Section>
      <Section title="Install"><InstallApp /></Section>
      <Section title="Backup">
        <p className="text-mute">Progress lives only in this browser. To move between phone and computer, export here and import there.</p>
        <div className="flex flex-wrap items-start gap-2.5"><Btn onClick={exportBackup}>Export backup</Btn><ImportBackup /></div>
        <div><button type="button" className="min-h-11 font-semibold text-bad underline" onClick={() => { if (confirm('Erase all progress, streaks and custom drills on this device? Export a backup first if you might want them back.')) { setState(() => DEFAULTS); location.hash = '#/learn'; } }}>Erase everything on this device</button></div>
      </Section>
      </div>
    </Page>
  );
}
