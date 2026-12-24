import { useEffect, useMemo, useState, type CSSProperties } from 'react';

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** A small spray of noteheads from the middle of the card. */
export function Burst({ big }: { big?: boolean }) {
  const bits = useMemo(() => Array.from({ length: big ? 16 : 9 }, (_, i, ) => { const a = (i / (big ? 16 : 9)) * 2 * Math.PI + Math.random() * 0.4, r = (big ? 150 : 95) + Math.random() * 50; return { x: Math.cos(a) * r, y: Math.sin(a) * r * 0.7, s: 0.6 + Math.random() * 0.7, c: ['var(--ok)', 'var(--mark)', 'var(--accent)'][i % 3] }; }), [big]);
  if (calm()) return null;
  return <span aria-hidden="true" className="pointer-events-none absolute top-1/2 left-1/2">{bits.map((b, i) => <i key={i} className="bit" style={{ '--x': `${b.x}px`, '--y': `${b.y}px`, '--s': b.s, background: b.c } as CSSProperties} />)}</span>;
}
/** Falling notes for a good result. */
export function Confetti() {
  const bits = useMemo(() => Array.from({ length: 36 }, (_, i) => ({ l: Math.random() * 100, d: Math.random() * 0.9, t: 2.2 + Math.random() * 1.6, r: Math.random() * 540 - 270, g: '♪♩♫●'[i % 4], c: ['var(--accent)', 'var(--mark)', 'var(--ok)', 'var(--h1)'][i % 4], z: 14 + Math.random() * 16 })), []);
  if (calm()) return null;
  return <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-40 overflow-hidden">{bits.map((b, i) => <span key={i} className="fall" style={{ left: `${b.l}%`, animationDelay: `${b.d}s`, animationDuration: `${b.t}s`, color: b.c, fontSize: b.z, '--r': `${b.r}deg` } as CSSProperties}>{b.g}</span>)}</div>;
}
export function CountUp({ to, suffix = '' }: { to: number; suffix?: string }) {
  const [v, setV] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (calm()) { setV(to); return; }
    const t0 = performance.now(); let raf = 0;
    const f = (t: number) => { const k = Math.min(1, (t - t0) / 800); setV(Math.round(to * (1 - (1 - k) ** 3))); if (k < 1) raf = requestAnimationFrame(f); };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [to]);
  return <>{v.toLocaleString()}{suffix}</>;
}
export function Ring({ value, children, size = 150 }: { value: number; children: React.ReactNode; size?: number }) {
  const [on, setOn] = useState(false);
  useEffect(() => { const t = requestAnimationFrame(() => setOn(true)); return () => cancelAnimationFrame(t); }, []);
  const c = 2 * Math.PI * 44;
  return (
    <div className="relative grid shrink-0 place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90" aria-hidden="true">
        <circle cx="50" cy="50" r="44" fill="none" stroke="var(--line)" strokeWidth="9" />
        <circle cx="50" cy="50" r="44" fill="none" stroke={value >= 0.8 ? 'var(--ok)' : 'var(--accent)'} strokeWidth="9" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - (on ? Math.max(0.001, Math.min(1, value)) : 0.001))} style={{ transition: 'stroke-dashoffset 900ms cubic-bezier(.2,.8,.2,1)' }} />
      </svg>
      <div className="text-center">{children}</div>
    </div>
  );
}
