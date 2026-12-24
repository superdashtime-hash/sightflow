import { useEffect, useRef, useState } from 'react';
import type { Fretted } from '../music/instruments';
import { STRING_NAMES, TUNING } from '../music/theory';
import { Btn } from './ui';

const FRETS = 5;
/** The neck as TAB shows it: first string on top, nut on the left. */
export function Fretboard({ ins, answer, chosen, onAnswer }: { ins: Fretted; answer: number | null; chosen: { s: number; f: number } | null; onAnswer?: (midi: number, s: number, f: number) => void }) {
  const tun = TUNING[ins], n = tun.length, gap = 34, w = 380, nut = 58, fw = (w - nut - 8) / FRETS, h = gap * (n - 1) + 40;
  const cx = (f: number) => (f ? nut + fw * (f - 0.5) : 36), y = (i: number) => 20 + i * gap;
  return (
    <svg viewBox={`0 0 ${w} ${h + 16}`} className="mx-auto block max-h-[42dvh] w-full max-w-xl" role="group" aria-label={`${ins} neck, first five frets`}>
      <rect x={nut} y="8" width={fw * FRETS} height={h - 16} rx="4" fill="var(--wood)" />
      {[3, 5].map((f) => <circle key={f} cx={cx(f)} cy={h / 2} r="6" fill="var(--card)" opacity=".55" />)}
      {Array.from({ length: FRETS + 1 }, (_, f) => <line key={f} x1={nut + fw * f} x2={nut + fw * f} y1="8" y2={h - 8} stroke={f ? 'var(--staff)' : 'var(--ink)'} strokeWidth={f ? 2 : 6} />)}
      {tun.map((_, i) => <g key={i}><line x1={nut} x2={w - 8} y1={y(i)} y2={y(i)} stroke="var(--ink)" strokeWidth={1 + i * 0.4} opacity=".8" /><text x="8" y={y(i) + 5} fontSize="13" fontWeight="700" fill="var(--mute)">{STRING_NAMES[ins][i].replace(/high |low |short /, '')}</text></g>)}
      {Array.from({ length: FRETS }, (_, f) => <text key={f} x={cx(f + 1)} y={h + 10} textAnchor="middle" fontSize="12" fill="var(--mute)">{f + 1}</text>)}
      {tun.flatMap((t, i) => Array.from({ length: FRETS + 1 }, (_, f) => {
        if (ins === 'banjo' && i === 4 && f) return null; // the short string starts at the fifth fret
        const right = answer !== null && t + f === answer, wrong = chosen?.s === i && chosen.f === f && !right, on = right || wrong;
        const go = () => answer === null && onAnswer?.(t + f, i, f);
        return (
          <g key={`${i}-${f}`} role={onAnswer ? 'button' : undefined} tabIndex={onAnswer && answer === null ? 0 : -1} aria-label={`${STRING_NAMES[ins][i]} string, ${f ? `fret ${f}` : 'open'}`} className={onAnswer && answer === null ? 'fret cursor-pointer' : ''} onClick={go}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); go(); } }}>
            <rect x={f ? nut + fw * (f - 1) : 22} y={y(i) - gap / 2} width={f ? fw : nut - 24} height={gap} fill="transparent" />
            <circle className={on ? 'pop' : 'dot'} cx={cx(f)} cy={y(i)} r="12" fill={right ? 'var(--ok)' : wrong ? 'var(--bad)' : f ? 'var(--accent)' : 'var(--card)'} stroke={on ? 'none' : f ? 'none' : 'var(--edge)'} strokeWidth="2" opacity={on || !f ? 1 : 0} />
          </g>
        );
      }))}
    </svg>
  );
}

export function ChordBox({ frets }: { frets: string }) {
  const n = frets.length, g = 26, top = 34, left = 24, w = g * (n - 1), rows = 5;
  return (
    <svg viewBox={`0 0 ${w + 48} ${top + rows * g + 12}`} className="ink-in h-52 max-h-[36dvh]" role="img" aria-label={`Chord diagram, frets ${frets.split('').join(' ')}`}>
      <rect x={left - 1} y={top - 5} width={w + 2} height="6" fill="var(--ink)" />
      {Array.from({ length: rows + 1 }, (_, i) => <line key={i} x1={left} x2={left + w} y1={top + i * g} y2={top + i * g} stroke="var(--staff)" strokeWidth="1.5" />)}
      {[...frets].map((ch, i) => { const x = left + i * g; return (
        <g key={i}><line x1={x} x2={x} y1={top} y2={top + rows * g} stroke="var(--staff)" strokeWidth="1.5" />
          {ch === 'x' ? <path d={`M${x - 5} 12l10 10m0-10l-10 10`} stroke="var(--mute)" strokeWidth="2" /> : ch === '0' ? <circle cx={x} cy="17" r="5" fill="none" stroke="var(--mute)" strokeWidth="2" /> : <circle className="pop" style={{ animationDelay: `${120 + i * 50}ms` }} cx={x} cy={top + (+ch - 0.5) * g} r="9" fill="var(--accent)" />}</g>); })}
    </svg>
  );
}

/** Three piston valves. Press the combination, then check. */
export function Valves({ show, chosen, onAnswer }: { show: string | null; chosen?: string | null; onAnswer?: (combo: string) => void }) {
  const [down, setDown] = useState<number[]>([]);
  const state = show !== null ? (show === '0' ? [] : show.split('').map(Number)) : down;
  const toggle = (v: number) => show === null && onAnswer && setDown((d) => (d.includes(v) ? d.filter((x) => x !== v) : [...d, v].sort()));
  const send = () => { if (show === null) onAnswer?.(down.join('') || '0'); };
  const ref = useRef({ toggle, send }); ref.current = { toggle, send };
  useEffect(() => {
    if (!onAnswer) return;
    const h = (e: KeyboardEvent) => { if (['1', '2', '3'].includes(e.key)) ref.current.toggle(+e.key); else if (e.key === 'Enter' && !(e.target as HTMLElement).closest('button')) ref.current.send(); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onAnswer]);
  return (
    <div className="mx-auto w-full max-w-sm">
      <div className="flex justify-center gap-4">
        {[1, 2, 3].map((v) => { const on = state.includes(v), miss = show !== null && chosen != null && chosen.includes(String(v)) !== on; return (
          <button key={v} type="button" disabled={show !== null || !onAnswer} aria-pressed={on} aria-label={`Valve ${v}`} onClick={() => toggle(v)} className="relative h-32 w-20 short:h-24">
            <span className="absolute inset-x-1 bottom-0 h-16 rounded-b-xl rounded-t-md border-2 border-edge bg-card short:h-12" />
            <span className="absolute left-1/2 h-14 w-2 -translate-x-1/2 bg-edge transition-[top] duration-100" style={{ top: on ? 48 : 20 }} />
            <span className={`absolute inset-x-2 grid h-9 place-items-center rounded-xl border-2 text-lg font-bold transition-[top] duration-100 ${miss ? 'border-bad' : on ? 'border-accent' : 'border-edge'} ${on ? 'bg-accent text-on-accent' : 'bg-card'}`} style={{ top: on ? 34 : 4 }}>{v}</span>
          </button>); })}
      </div>
      {onAnswer && show === null && <Btn main className="mt-4 w-full" onClick={send}>{down.length ? `Check valve${down.length > 1 ? 's' : ''} ${down.join(' + ')}` : 'Check: open, no valves'}</Btn>}
    </div>
  );
}
