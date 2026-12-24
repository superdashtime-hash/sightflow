import { useMemo } from 'react';
import { playNotes } from '../audio/synth';
import InstallApp from '../components/InstallApp';
import ScoreView from '../components/ScoreView';
import { Bar, Icon, LinkBtn } from '../components/ui';
import { LESSONS, UNITS, type Lesson } from '../music/lessons';
import { instrumentOf } from '../music/presets';
import type { Score } from '../music/score';
import { midi, parsePitch } from '../music/theory';
import { dayKey, storageOk, streak, useStore } from '../store';

const SCALE = ['C4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5'];

export default function Home() {
  const s = useStore((x) => x);
  const ins = instrumentOf(s.profile.instrument), goal = s.settings.goal, today = s.days[dayKey()];
  const path = ins.lessons.map((id) => LESSONS.find((l) => l.id === id)!);
  const next = path.find((l) => (s.lessons[l.id]?.best ?? 0) < 4) ?? LESSONS.find((l) => !s.lessons[l.id]);
  const n = streak(s.days);
  // The week as a melody: each practiced day is a note whose height is that day's XP; a day off is a rest.
  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
    const pitches: number[] = [];
    const notes = days.map((d, i) => {
      const xp = s.days[dayKey(d)]?.xp ?? 0, lab = i === 6 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' });
      if (!xp) return { dur: 'q' as const, rest: true, lab, color: 'var(--mute)' };
      const p = parsePitch(SCALE[Math.min(7, Math.floor((xp / goal) * 5))]); pitches.push(midi(p));
      return { dur: 'q' as const, keys: [p], lab, color: i === 6 ? 'var(--accent)' : undefined };
    });
    const score: Score = { clef: 'treble', measures: [{ notes, final: true }], description: `Your last seven days: practiced on ${pitches.length}` };
    return { score, pitches };
  }, [s.days, goal]);

  return (
    <div className="rise mx-auto w-full max-w-4xl py-6 md:py-10">
      {!storageOk && <p role="alert" className="mb-4 rounded-xl bg-bad-soft p-3">Your browser is blocking storage, so progress will be lost when you close this page.</p>}
      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
          <h1 className="text-2xl md:text-3xl">Your week, written out</h1>
          <p className="flex items-center gap-1.5 font-bold"><span className={n ? 'text-warn' : 'text-mute'}><Icon name="flame" size={20} /></span>{n ? `${n}-day streak` : 'No streak yet'}</p>
        </div>
        <ScoreView score={week.score} maxScale={1.5} className="px-3 py-2" />
        <div className="border-t border-line p-5">
          <div className="mb-4 flex items-center gap-4"><Bar value={(today?.xp ?? 0) / goal} label="Today's goal" /><span className="text-sm font-semibold whitespace-nowrap tabular-nums">{today?.xp ?? 0} / {goal} XP</span></div>
          <div className="flex flex-wrap gap-2.5">
            <LinkBtn main href="#/play/today" className="flex-1 text-lg">Start today's practice</LinkBtn>
            {week.pitches.length > 1 && <button type="button" className="key grid min-h-12 w-14 place-items-center" aria-label="Play your week" onClick={() => playNotes(week.pitches)}><Icon name="sound" /></button>}
          </div>
        </div>
      </section>

      <div className="mt-3"><InstallApp quiet /></div>

      {next && (
        <section className="mt-8">
          <h2 className="mb-3 text-2xl">Next lesson</h2>
          <a href={`#/lesson/${next.id}`} className="key flex items-center gap-4 border-accent p-4">
            <span className="min-w-0 flex-1"><b className="block text-lg">{next.title}</b><span className="text-mute">{next.blurb}</span></span>
            <span className="grid h-11 w-11 place-items-center rounded-full bg-accent text-on-accent"><Icon name="play" size={18} /></span>
          </a>
        </section>
      )}
      <section className="mt-8">
        <h2 className="text-2xl">Your {ins.id === 'general' ? '' : ins.name.toLowerCase() + ' '}path</h2>
        <p className="mb-3 text-mute">Lessons picked for you. Each takes about two minutes.</p>
        <List items={path} />
      </section>
      {UNITS.map((u) => (
        <section key={u.id} className="mt-8"><h2 className="mb-3 text-2xl">{u.title}</h2><List items={u.lessons} /></section>
      ))}
    </div>
  );
}
function List({ items }: { items: Lesson[] }) {
  const done = useStore((s) => s.lessons);
  return (
    <ul className="grid gap-2.5 sm:grid-cols-2">
      {items.map((l) => { const best = done[l.id]?.best; return (
        <li key={l.id}><a href={`#/lesson/${l.id}`} className="key flex h-full items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1"><b className="block">{l.title}</b><span className="text-sm text-mute">{l.blurb}</span></span>
          {best !== undefined && <span className={`flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold ${best >= 4 ? 'bg-ok-soft text-ok' : 'bg-line text-ink'}`}>{best >= 4 && <Icon name="check" size={14} />}{best}/5</span>}
        </a></li>); })}
    </ul>
  );
}
