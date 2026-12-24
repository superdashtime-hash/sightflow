import { useMemo, useRef } from 'react';
import { playNotes } from '../audio/synth';
import InstallApp from '../components/InstallApp';
import ScoreView, { sing, type ScoreLayout } from '../components/ScoreView';
import { Bar, Icon, LinkBtn, type IconName } from '../components/ui';
import { LESSONS, UNITS, type Lesson } from '../music/lessons';
import { instrumentOf } from '../music/instruments';
import { pathFor } from '../music/presets';
import type { Score } from '../music/score';
import { midi, parsePitch } from '../music/theory';
import { dayKey, storageOk, streak, useStore } from '../store';

const SCALE = ['C4', 'E4', 'G4', 'A4', 'C5', 'D5', 'E5', 'G5'];

export default function Home() {
  const s = useStore((x) => x);
  const ins = instrumentOf(s.profile.instrument), goal = s.settings.goal, today = s.days[dayKey()];
  const path = pathFor(ins).map((id) => LESSONS.find((l) => l.id === id)!);
  const next = path.find((l) => (s.lessons[l.id]?.best ?? 0) < 4) ?? LESSONS.find((l) => !s.lessons[l.id]);
  const n = streak(s.days), drawn = useRef<ScoreLayout | null>(null);
  // The week as a melody: each practiced day is a note whose height is that day's XP; a day off is a rest.
  const week = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 6 + i); return d; });
    const pitches: number[] = [], at: number[] = [];
    const notes = days.map((d, i) => {
      const xp = s.days[dayKey(d)]?.xp ?? 0, lab = i === 6 ? 'Today' : d.toLocaleDateString(undefined, { weekday: 'short' });
      if (!xp) return { dur: 'q' as const, rest: true, lab, color: 'var(--mute)' };
      const p = parsePitch(SCALE[Math.min(7, Math.floor((xp / goal) * 5))]); at[i] = pitches.length * 0.28; pitches.push(midi(p));
      return { dur: 'q' as const, keys: [p], lab, color: i === 6 ? 'var(--accent)' : undefined };
    });
    const score: Score = { clef: 'treble', measures: [{ notes, final: true }], description: `Your last seven days: practiced on ${pitches.length}` };
    return { score, pitches, at };
  }, [s.days, goal]);

  const passed = (l: Lesson) => (s.lessons[l.id]?.best ?? 0) >= 4, donePath = path.filter(passed).length;
  const games: [string, IconName, string, string][] = [['#/flow', 'flow', 'Flow', 'Read a moving staff'], ['#/play/today/sprint', 'bolt', 'Sprint', 'As many as you can in 60 s'], ['#/play/today/lives', 'heart', 'Three lives', 'How far can you get?'], ['#/play/ear', 'sound', 'By ear', 'Name what you hear']];
  const openUnit = UNITS.find((u) => u.lessons.some((l) => !passed(l)))?.id;

  return (
    <div className="rise mx-auto w-full max-w-6xl py-6 md:py-8 short:py-3">
      {!storageOk && <p role="alert" className="mb-4 rounded-xl bg-bad-soft p-3">Your browser is blocking storage, so progress will be lost when you close this page.</p>}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)] lg:gap-6">
        <section className="card flex flex-col overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 pt-5">
            <h1 className="text-2xl md:text-3xl">Your week, written out</h1>
            <p className="flex items-center gap-1.5 font-bold"><span className={n ? 'text-warn' : 'text-mute'}><Icon name="flame" size={20} /></span>{n ? `${n}-day streak` : 'No streak yet'}</p>
          </div>
          <div className="week ink-in grid flex-1 place-items-center"><ScoreView score={week.score} maxScale={1.7} layoutRef={drawn} className="px-3 py-2" /></div>
          <div className="border-t border-line p-5">
            <div className="mb-4 flex items-center gap-4"><Bar value={(today?.xp ?? 0) / goal} label="Today's goal" /><span className="text-sm font-semibold whitespace-nowrap tabular-nums">{today?.xp ?? 0} / {goal} XP</span></div>
            <div className="flex flex-wrap gap-2.5">
              <LinkBtn main href="#/play/today" className="flex-1 text-lg">Start today's practice</LinkBtn>
              {week.pitches.length > 1 && <button type="button" className="key grid min-h-12 w-14 place-items-center" aria-label="Play your week" onClick={() => { playNotes(week.pitches); sing(drawn.current, week.at); }}><Icon name="sound" /></button>}
            </div>
          </div>
        </section>
        <div className="flex flex-col gap-4">
          {next && <a href={`#/lesson/${next.id}`} className="key flex items-center gap-4 border-accent p-4">
            <span className="min-w-0 flex-1"><span className="text-sm font-semibold text-mute">Next lesson</span><b className="block text-xl leading-tight">{next.title}</b><span className="text-mute">{next.blurb}</span></span>
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-accent text-on-accent"><Icon name="play" size={18} solid /></span>
          </a>}
          <section className="flex flex-1 flex-col"><h2 className="mb-2 text-xl">Quick games</h2>
            <ul className="stagger grid flex-1 grid-cols-2 gap-2.5">{games.map(([href, icon, name, sub]) => <li key={href}><a href={href} className="key flex h-full flex-col gap-1 p-3.5"><span className="text-accent"><Icon name={icon} size={26} /></span><b className="text-lg leading-tight">{name}</b><span className="text-sm leading-snug text-mute">{sub}</span></a></li>)}</ul>
          </section>
        </div>
      </div>

      <div className="mt-3"><InstallApp quiet /></div>

      <section className="mt-8">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-x-6 gap-y-2"><div><h2 className="text-2xl">Your {ins.id === 'general' ? '' : ins.name.toLowerCase() + ' '}path</h2><p className="text-mute">Lessons picked for you. Each takes about two minutes.</p></div>
          <div className="flex w-full max-w-60 items-center gap-3"><Bar value={donePath / path.length} label="Path progress" /><span className="text-sm font-semibold whitespace-nowrap tabular-nums">{donePath} of {path.length}</span></div></div>
        <List items={path} />
      </section>
      <h2 className="mt-10 mb-3 text-2xl">All lessons</h2>
      <div className="grid gap-2.5">
        {UNITS.map((u) => { const k = u.lessons.filter(passed).length; return (
          <details key={u.id} open={u.id === openUnit} className="unit card">
            <summary className="flex min-h-14 cursor-pointer items-center gap-3 px-4 py-2"><span className="chev text-mute"><Icon name="back" size={18} /></span><b className="flex-1 text-lg">{u.title}</b>
              <span className={`text-sm font-semibold tabular-nums ${k === u.lessons.length ? 'text-ok' : 'text-mute'}`}>{k} of {u.lessons.length}</span></summary>
            <div className="px-3 pb-4 sm:px-4"><List items={u.lessons} /></div>
          </details>); })}
      </div>
    </div>
  );
}
function List({ items }: { items: Lesson[] }) {
  const done = useStore((s) => s.lessons);
  return (
    <ul className="stagger grid gap-2.5 sm:grid-cols-2 xl:grid-cols-3">
      {items.map((l) => { const best = done[l.id]?.best; return (
        <li key={l.id}><a href={`#/lesson/${l.id}`} className="key flex h-full items-center gap-3 px-4 py-3">
          <span className="min-w-0 flex-1"><b className="block">{l.title}</b><span className="text-sm text-mute">{l.blurb}</span></span>
          {best !== undefined && <span className={`flex items-center gap-1 rounded-lg px-2 py-1 text-sm font-bold ${best >= 4 ? 'bg-ok-soft text-ok' : 'bg-line text-ink'}`}>{best >= 4 && <Icon name="check" size={14} />}{best}/5</span>}
        </a></li>); })}
    </ul>
  );
}
