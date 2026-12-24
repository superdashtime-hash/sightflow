import type { ButtonHTMLAttributes, ReactNode } from 'react';

export function Btn({ main, className = '', ...p }: ButtonHTMLAttributes<HTMLButtonElement> & { main?: boolean }) {
  return <button type="button" {...p} className={`key ${main ? 'key-main' : ''} min-h-12 px-5 py-2 font-semibold disabled:opacity-45 ${className}`} />;
}
export function LinkBtn({ main, className = '', href, children }: { main?: boolean; className?: string; href: string; children: ReactNode }) {
  return <a href={href} className={`key ${main ? 'key-main' : ''} inline-flex min-h-12 items-center justify-center text-center px-5 py-2 font-semibold ${className}`}>{children}</a>;
}
export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: { v: T; t: ReactNode }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl border border-line bg-bg p-1">
      {options.map((o) => (
        <button key={String(o.v)} type="button" aria-pressed={o.v === value} onClick={() => onChange(o.v)}
          className={`min-h-10 min-w-0 flex-1 rounded-lg px-2.5 text-sm font-semibold whitespace-nowrap ${o.v === value ? 'bg-card text-ink shadow-sm ring-1 ring-edge' : 'text-mute'}`}>{o.t}</button>
      ))}
    </div>
  );
}
export function Chip({ on, onClick, children }: { on: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick}
      className={`min-h-11 rounded-xl border px-3.5 text-sm font-semibold ${on ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-card text-ink'}`}>
      {on && <span aria-hidden="true">✓ </span>}{children}
    </button>
  );
}
export function Bar({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(1, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v * 100)} aria-valuemin={0} aria-valuemax={100} className="h-2.5 w-full min-w-0 flex-1 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${v * 100}%` }} />
    </div>
  );
}
const ICONS = {
  learn: 'M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.500A2.5 2.5 0 0 0 4 20.500zM4 20.500A2.5 2.5 0 0 0 6.5 21H20',
  practice: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM20 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  rhythm: 'M8 3h8l4 18H4zM12 16l6-10M6 16h12',
  progress: 'M4 20V12M10 20V4M16 20v-6M21 20H3',
  settings: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8 19.500a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z',
  close: 'M5 5l14 14M19 5L5 19',
  play: 'M7 4v16l13-8z',
  back: 'M15 4l-8 8 8 8',
  flame: 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 1.5-2 .5-5.5 2-9.500z',
  sound: 'M4 9v6h4l5 4V5L8 9zM16.5 8.500a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  heart: 'M12 20S4 15 4 9.200A4.2 4.2 0 0 1 12 7.2 4.2 4.2 0 0 1 20 9.200C20 15 12 20 12 20z',
  flow: 'M3 7h18M3 12h18M3 17h18M8 17V9M16 12V5',
  keys: 'M4 4h16v16H4zM9.3 4v16M14.7 4v16M7.5 4v9h3.600V4M12.9 4v9h3.600V4',
  frets: 'M5 3v18M10 3v18M14 3v18M19 3v18M5 3h14M5 9h14M5 15h14M5 21h14',
  strings: 'M14 4a2 2 0 1 0-3 1.700C15 9 9 15 13 18.300A2 2 0 1 0 10 20M9.5 12h5',
  voice: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.500V21',
  wood: 'M4 17L17 4l3 3L7 20zM9.5 14.500h.01M12 12h.01M14.5 9.500h.01',
  brass: 'M3 12h11c3 0 5-2 7-5v10c-2-3-4-5-7-5M7 12v4a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2v-4M8.5 9v3M11.5 9v3',
  perc: 'M4 9c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 9v7c0 1.7 3.6 3 8 3s8-1.3 8-3V9M15 2l-4 6',
  general: 'M9 18V5l10-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zM19 16a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
  bolt: 'M13 3L5 13.500h6L10 21l8-10.500h-6z',
  check: 'M4 12.500l5.5 5.500L20 7',
};
export type IconName = keyof typeof ICONS;
export function Icon({ name, size = 22, solid }: { name: IconName; size?: number; solid?: boolean }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[name]} /></svg>;
}
export function Logo({ size = 30 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect width="64" height="64" rx="15" fill="#2743c9" />
      <g fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="2.2"><path d="M6 20c14-6 24 6 52-2M6 29c14-6 24 6 52-2M6 38c14-6 24 6 52-2M6 47c14-6 24 6 52-2" /></g>
      <path d="M40.5 37V12" stroke="#ffd84a" strokeWidth="4" strokeLinecap="round" /><ellipse cx="32" cy="38.5" rx="10" ry="7.5" transform="rotate(-20 32 38.5)" fill="#ffd84a" />
    </svg>
  );
}
export const Page = ({ title, lead, children, action }: { title: string; lead?: string; children: ReactNode; action?: ReactNode }) => (
  <div className="rise mx-auto w-full max-w-6xl py-6 md:py-10">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div><h1 className="text-3xl md:text-4xl">{title}</h1>{lead && <p className="mt-1 max-w-prose text-mute">{lead}</p>}</div>{action}
    </div>
    {children}
  </div>
);
