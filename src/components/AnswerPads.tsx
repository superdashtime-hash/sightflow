import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { startMic, type MicFrame } from '../audio/mic';
import type { MidiState } from '../audio/midi';
import { CLEF_BOTTOM, LETTERS, MODNAMES, accLabel, fromDia, midiName, mod, type Clef } from '../music/theory';
import { updateSettings, useStore } from '../store';
import ScoreView, { type ScoreLayout } from './ScoreView';
import { Btn } from './ui';

export function NamePad({ accidentals, doubles, disabled, onAnswer }: { accidentals: boolean; doubles: boolean; disabled: boolean; onAnswer: (g: { l: number; a: number }) => void }) {
  const [acc, setAcc] = useState(0);
  const send = (l: number) => { if (!disabled) { onAnswer({ l, a: accidentals ? acc : 0 }); setAcc(0); } };
  const ref = useRef(send); ref.current = send;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement).closest('input,select')) return;
      const l = LETTERS.indexOf(e.key.toUpperCase());
      if (l >= 0) ref.current(l);
      else if (accidentals && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); setAcc((a) => Math.max(doubles ? -2 : -1, Math.min(doubles ? 2 : 1, a + (e.key === 'ArrowUp' ? 1 : -1)))); }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [accidentals, doubles]);
  return (
    <div className="mx-auto grid w-full max-w-xl gap-2.5">
      {accidentals && (
        <div className="flex gap-2" role="group" aria-label="Accidental to add">
          {(doubles ? [-2, -1, 0, 1, 2] : [-1, 0, 1]).map((a) => (
            <button key={a} type="button" disabled={disabled} aria-pressed={acc === a} onClick={() => setAcc(a)} aria-label={['Double flat', 'Flat', 'Natural', 'Sharp', 'Double sharp'][a + 2]}
              className={`min-h-11 flex-1 rounded-xl border text-xl ${acc === a ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-card'}`}>{accLabel(a)}</button>
          ))}
        </div>
      )}
      <div className="grid grid-cols-7 gap-1.5">
        {LETTERS.map((x, l) => <button key={x} type="button" disabled={disabled} onClick={() => send(l)} className="key min-h-16 px-0 text-xl short:min-h-12 font-bold disabled:opacity-60">{x}{accidentals && acc !== 0 && <span className="text-accent">{accLabel(acc)}</span>}</button>)}
      </div>
    </div>
  );
}

const WHITE = [0, 2, 4, 5, 7, 9, 11], BLACK: [number, number][] = [[1, 0], [3, 1], [6, 3], [8, 4], [10, 5]];
export function Piano({ clef, disabled, onAnswer, lit = {} }: { clef: Clef; disabled: boolean; onAnswer: (midi: number) => void; lit?: Record<number, string> }) {
  const strict = useStore((s) => s.settings.strictOctave);
  const wide = useSyncExternalStore((f) => { addEventListener('resize', f); return () => removeEventListener('resize', f); }, () => innerWidth >= 700 && innerHeight > 520);
  const octs = wide ? 2 : 1;
  const home = clef === 'treble' ? 4 : clef === 'bass' ? (wide ? 2 : 3) : 3;
  const [shift, setShift] = useState(0);
  useEffect(() => setShift(0), [clef]);
  const base = home + shift;
  const whites = Array.from({ length: octs * 7 + 1 }, (_, i) => 12 * (base + 1 + Math.floor(i / 7)) + WHITE[i % 7]);
  const w = 100 / whites.length;
  const color = (m: number) => lit[m] ?? (strict ? undefined : lit[mod(m, 12)]);
  return (
    <div className="mx-auto w-full max-w-2xl">
      {strict && (
        <div className="mb-2 flex items-center justify-between text-sm font-semibold">
          <Btn className="min-h-11" disabled={base <= 1} onClick={() => setShift(shift - 1)}>Lower</Btn>
          <span className="text-mute">C{base} to C{base + octs}</span>
          <Btn className="min-h-11" disabled={base + octs >= 8} onClick={() => setShift(shift + 1)}>Higher</Btn>
        </div>
      )}
      <div className="relative h-40 touch-none select-none md:h-44 short:h-28" role="group" aria-label="Piano keyboard">
        {whites.map((m, i) => (
          <button key={m} type="button" disabled={disabled} aria-label={`${midiName(m)}${strict ? Math.floor(m / 12) - 1 : ''}`} onPointerDown={() => !disabled && onAnswer(m)} onKeyDown={(e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); onAnswer(m); } }}
            className="absolute top-0 flex h-full items-end justify-center rounded-b-lg border border-[#a9b0c2] bg-white pb-2 text-sm font-semibold text-[#5a6276] active:bg-[#dfe5ff]"
            style={{ left: `${i * w}%`, width: `${w}%`, background: color(m) }}>{mod(m, 12) === 0 ? (strict ? `C${Math.floor(m / 12) - 1}` : 'C') : ''}</button>
        ))}
        {Array.from({ length: octs }, (_, o) => BLACK.map(([s, after]) => {
          const m = 12 * (base + 1 + o) + s;
          return <button key={m} type="button" disabled={disabled} aria-label={MODNAMES[s]} onPointerDown={() => !disabled && onAnswer(m)} onKeyDown={(e) => { if (!e.repeat && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); onAnswer(m); } }}
            className="absolute top-0 z-10 h-[60%] rounded-b-md bg-[#1b2030] ring-1 ring-black active:bg-[#4458b8]" style={{ left: `${(o * 7 + after + 1) * w - w * 0.31}%`, width: `${w * 0.62}%`, background: color(m) }} />;
        }))}
      </div>
    </div>
  );
}

export function MicPad({ onAnswer }: { onAnswer: (midi: number) => void }) {
  const transpose = useStore((s) => s.settings.transpose);
  const [on, setOn] = useState(false), [err, setErr] = useState(''), [frame, setFrame] = useState<MicFrame>({ midi: null, level: 0 });
  const cb = useRef(onAnswer); cb.current = onAnswer;
  useEffect(() => {
    if (!on) return;
    let stop: (() => void) | null = null, dead = false;
    startMic((m) => cb.current(m), setFrame).then((s) => { if (dead) s(); else stop = s; }, (e: Error) => { if (!dead) { setErr(e.message); setOn(false); } });
    return () => { dead = true; stop?.(); };
  }, [on]);
  if (!on) return (
    <div className="mx-auto max-w-md text-center">
      {err && <p role="alert" className="mb-3 text-bad">{err}</p>}
      <p className="mb-3 text-mute">Play the note on your instrument, or sing it. Sound is analyzed on this device and never recorded.</p>
      <Btn main onClick={() => { setErr(''); setOn(true); }}>Turn on microphone</Btn>
    </div>
  );
  const m = frame.midi === null ? null : frame.midi + transpose, cents = m === null ? 0 : Math.round((m - Math.round(m)) * 100);
  return (
    <div className="mx-auto max-w-md text-center">
      <div className="font-display text-5xl font-bold" style={{ minHeight: '3.500rem' }}>{m === null ? '–' : midiName(Math.round(m))}</div>
      <div className="relative mx-auto my-3 h-2 w-56 rounded-full bg-line" aria-hidden="true">
        <span className="absolute left-1/2 h-2 w-0.5 bg-mute" />
        {m !== null && <span className={`absolute -top-1 h-4 w-4 -translate-x-1/2 rounded-full ${Math.abs(cents) < 20 ? 'bg-ok' : 'bg-warn'}`} style={{ left: `${50 + cents}%` }} />}
      </div>
      <p className="text-sm text-mute">{m === null ? (frame.level > 0.05 ? 'Hearing sound, waiting for a steady note' : 'Listening. Hold the note for a moment.') : Math.abs(cents) < 20 ? 'In tune' : cents > 0 ? 'A little sharp' : 'A little flat'}</p>
    </div>
  );
}

export function MidiPad({ midi }: { midi: MidiState }) {
  const id = useStore((s) => s.settings.midiId);
  const msg = midi.status === 'unsupported' ? 'This browser does not support MIDI keyboards (Safari and all iPhone and iPad browsers do not). Use Chrome, Edge or Firefox on a computer or Android, or answer with the microphone instead.'
    : midi.status === 'denied' ? 'MIDI access is blocked. Allow MIDI devices in your browser\'s site settings and reload.'
      : midi.status === 'off' ? 'Connecting to MIDI…' : !midi.devices.length ? 'No keyboard found yet. Plug it in by USB or pair it over Bluetooth and it will appear here.' : '';
  if (msg) return <p className="mx-auto max-w-md text-center text-mute">{msg}</p>;
  return (
    <div className="mx-auto max-w-md text-center">
      <p className="mb-2 font-semibold">Play the note on your keyboard</p>
      <label className="text-sm text-mute">Listening to <select className="field ml-1 text-ink" value={midi.devices.some((d) => d.id === id) ? id : 'all'} onChange={(e) => updateSettings({ midiId: e.target.value })}>
        <option value="all">All devices</option>{midi.devices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select></label>
    </div>
  );
}

const MAJ = ['C', 'G', 'D', 'A', 'E', 'B/C♭', 'F♯/G♭', 'D♭/C♯', 'A♭', 'E♭', 'B♭', 'F'], MIN = ['Am', 'Em', 'Bm', 'F♯m', 'C♯m', 'G♯m/A♭m', 'D♯m/E♭m', 'B♭m/A♯m', 'Fm', 'Cm', 'Gm', 'Dm'];
export function Circle({ minor, correct, chosen, onAnswer }: { minor: boolean; correct: number | null; chosen: number | null; onAnswer: (i: number) => void }) {
  return (
    <svg viewBox="0 0 320 320" className="mx-auto w-full max-w-[min(21rem,44dvh)]" role="group" aria-label="Circle of fifths">
      <circle cx="160" cy="160" r="122" fill="none" stroke="var(--line)" strokeWidth="2" />
      <text x="160" y="156" textAnchor="middle" className="fill-ink font-display text-xl font-bold">{minor ? 'Minor keys' : 'Major keys'}</text>
      <text x="160" y="178" textAnchor="middle" className="fill-mute text-[12px]">flats ← → sharps</text>
      {(minor ? MIN : MAJ).map((t, i) => {
        const a = (i / 12) * 2 * Math.PI - Math.PI / 2, x = 160 + 122 * Math.cos(a), y = 160 + 122 * Math.sin(a);
        const st = correct === i ? 'var(--ok)' : chosen === i ? 'var(--bad)' : null, parts = t.split('/');
        return (
          <g key={t} role="button" tabIndex={correct === null ? 0 : -1} aria-label={t} className="cursor-pointer" onClick={() => correct === null && onAnswer(i)} onKeyDown={(e) => { if (correct === null && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); e.stopPropagation(); onAnswer(i); } }}>
            <circle cx={x} cy={y} r="29" fill={st ?? 'var(--card)'} stroke={st ?? 'var(--edge)'} strokeWidth="1.5" />
            {parts.map((p, k) => <text key={p} x={x} y={y + (parts.length === 1 ? 6 : k ? 16 : -1)} textAnchor="middle" fontSize={parts.length === 1 ? 18 : 14} fontWeight="700" fill={st ? 'var(--card)' : 'var(--ink)'}>{p}</text>)}
          </g>
        );
      })}
    </svg>
  );
}

/** Tap or arrow-key a note onto the staff. */
export function PlaceStaff({ clef, answer, onAnswer }: { clef: Clef; answer: { want: number; got: number } | null; onAnswer: (d: number) => void }) {
  const b = CLEF_BOTTOM[clef];
  const [d, setD] = useState<number | null>(null);
  const lay = useRef<ScoreLayout | null>(null), box = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!answer) setD(null); }, [answer]);
  const at = (cy: number) => {
    const l = lay.current!, r = l.svg.getBoundingClientRect(), vb = l.svg.viewBox.baseVal;
    const y = vb.y + ((cy - r.top) / r.height) * vb.height;
    return b + Math.max(-7, Math.min(15, Math.round((l.rows[0].bottom - y) / 5)));
  };
  const note = (x: number, color: string) => ({ keys: [fromDia(x)], dur: 'w' as const, color });
  const score = {
    clef, description: `Empty ${clef} staff. Use the up and down arrow keys to move the note and Enter to place it.`,
    // Invisible notes at both extremes hold the drawing at one size while the note moves.
    measures: [{ notes: [note(b - 7, 'transparent'), ...(answer ? (answer.want === answer.got ? [note(answer.want, 'var(--ok)')] : [note(answer.got, 'var(--bad)'), note(answer.want, 'var(--ok)')]) : [d === null ? note(b + 4, 'transparent') : note(d, 'var(--accent)')]), note(b + 15, 'transparent')] }],
  };
  return (
    <div ref={box} tabIndex={0} role="application" aria-label="Staff. Arrow keys move the note, Enter places it." className="w-full cursor-pointer touch-none rounded-xl"
      onPointerMove={(e) => { if (!answer && (e.pointerType === 'mouse' || e.buttons)) setD(at(e.clientY)); }} onPointerDown={(e) => { if (!answer) { setD(at(e.clientY)); e.currentTarget.setPointerCapture(e.pointerId); } }}
      onPointerUp={(e) => { if (!answer) onAnswer(at(e.clientY)); }}
      onKeyDown={(e) => {
        if (answer) return;
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); setD((x) => Math.max(b - 7, Math.min(b + 15, (x ?? b + 4) + (e.key === 'ArrowUp' ? 1 : -1)))); }
        if (e.key === 'Enter' && d !== null) { e.preventDefault(); e.stopPropagation(); onAnswer(d); }
      }}>
      <ScoreView score={score} layoutRef={lay} maxScale={1.8} />
    </div>
  );
}
