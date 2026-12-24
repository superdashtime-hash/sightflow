import { useMemo, useState } from 'react';
import ScoreView from '../components/ScoreView';
import { LinkBtn, Page, Segmented } from '../components/ui';
import { mastery, type Items, type Stat } from '../engine/srs';
import { PRESETS, weakSkills } from '../music/presets';
import { noteSkill, skillLabel } from '../music/questions';
import type { Score } from '../music/score';
import { CLEFS, CLEF_BOTTOM, CLEF_NAME, fromDia, nameOct, type Clef } from '../music/theory';
import { dayKey, streak, useStore } from '../store';

const LEVELS = ['Weak', 'Learning', 'Good', 'Mastered'];
const levelOf = (s?: Stat) => (!s ? -1 : mastery(s) >= 0.8 ? 3 : mastery(s) >= 0.55 ? 2 : mastery(s) >= 0.3 ? 1 : 0);
const heat = (l: number) => (l < 0 ? 'var(--card)' : `var(--h${l})`);
const GROUPS: [string, string[]][] = [['Rhythm patterns', ['r', 'm', 'v']], ['Intervals', ['i', 'iq']], ['Keys and accidentals', ['k', 'a', 'en']], ['Scales and solfege', ['sc', 'sf']], ['Chords and harmony', ['c', 'nv', 'inv', 'rn', 'cd']], ['Ear training', ['er', 'ec', 'ml']], ['Neck, TAB and chord shapes', ['t', 'fb', 'bx']], ['Fingerings and transposing', ['vl', 'sl', 'bw', 'tr']], ['Drums and rudiments', ['d', 'ru']], ['Expression and form', ['s', 'rm', 'w']]];

export default function Progress() {
  const s = useStore((x) => x);
  const days = Object.values(s.days), n = days.reduce((a, d) => a + d.n, 0), ok = days.reduce((a, d) => a + d.ok, 0), timed = days.reduce((a, d) => a + d.timed, 0), ms = days.reduce((a, d) => a + d.ms, 0);
  const mastered = Object.values(s.items).filter((x) => levelOf(x) === 3).length, run = streak(s.days);
  const weak = weakSkills(s, 6);
  if (!n) return <Page title="Progress"><div className="card p-6"><p className="mb-4">Nothing to show yet. Finish one drill and your accuracy, speed and note map will appear here.</p><LinkBtn main href="#/play/today">Start today's practice</LinkBtn></div></Page>;
  return (
    <Page title="Progress">
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[['Daily streak', `${run} day${run === 1 ? '' : 's'}`], ['Accuracy', `${Math.round((100 * ok) / n)}%`], ['Average reaction', timed ? `${Math.round(ms / timed).toLocaleString()} ms` : '–'], ['Skills mastered', String(mastered)]].map(([k, v]) => (
          <div key={k} className="card p-4"><dt className="text-sm text-mute">{k}</dt><dd className="mt-1 text-2xl font-bold">{v}</dd></div>))}
      </dl>
      <Games best={s.best} />
      <div className="gap-6 xl:grid xl:grid-cols-[1.6fr_1fr]"><NoteMap items={s.items} /><Activity /></div>
      {weak.length > 0 && <section className="mt-8"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h2 className="text-2xl">Needs work</h2><LinkBtn main href="#/play/weak">Practice these</LinkBtn></div>
        <table className="card w-full border-separate overflow-hidden text-left"><thead className="text-sm text-mute"><tr><th className="px-4 pt-3 pb-1 font-semibold">Skill</th><th className="px-2 pt-3 pb-1 text-right font-semibold">Right</th><th className="px-4 pt-3 pb-1 text-right font-semibold">Avg. time</th></tr></thead>
          <tbody>{weak.map((id) => { const x = s.items[id]; return <tr key={id}><td className="px-4 py-2 font-semibold">{skillLabel(id)}</td><td className="px-2 text-right tabular-nums">{x.ok}/{x.n}</td><td className="px-4 text-right whitespace-nowrap tabular-nums">{x.ms ? `${x.ms} ms` : '–'}</td></tr>; })}</tbody></table></section>}
      <section className="mt-8"><h2 className="mb-3 text-2xl">Everything else</h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">{GROUPS.map(([title, ks]) => {
          const ids = Object.keys(s.items).filter((id) => ks.includes(id.split(':')[0])).sort((a, b) => mastery(s.items[b]) - mastery(s.items[a]));
          return ids.length ? <div key={title} className="card p-4"><h3 className="mb-2 font-bold">{title}</h3><ul className="grid gap-1.5">{ids.slice(0, 14).map((id) => { const l = levelOf(s.items[id]); return <li key={id} className="flex items-center gap-2.5 text-sm"><span className="h-3.5 w-3.5 shrink-0 rounded border border-edge" style={{ background: heat(l) }} /><span className="min-w-0 flex-1 truncate">{skillLabel(id)}</span><span className="text-mute">{LEVELS[l]}</span></li>; })}</ul></div> : null;
        })}</div></section>
    </Page>
  );
}

function Games({ best }: { best: Record<string, number> }) {
  const list = Object.entries(best).map(([k, v]) => { const [game, id] = k.split(':'); return { k, v, name: game === 'flow' ? 'Flow' : PRESETS.find((p) => p.id === id)?.name ?? (id === 'today' ? 'Today\'s practice' : 'Your drill'), how: game === 'flow' ? `${id} notes a minute` : game === 'sprint' ? '60-second sprint' : 'Three lives' }; }).sort((a, b) => b.v - a.v).slice(0, 8);
  return list.length ? <section className="mt-8"><h2 className="mb-3 text-2xl">Personal bests</h2><ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">{list.map((x) => <li key={x.k} className="card p-4"><b className="block text-2xl tabular-nums">{x.v}</b><span className="block font-semibold">{x.name}</span><span className="text-sm text-mute">{x.how}</span></li>)}</ul></section> : null;
}
function NoteMap({ items }: { items: Items }) {
  const counts = CLEFS.map((c) => Object.keys(items).filter((k) => k.startsWith(`n:${c}:`)).length);
  const [clef, setClef] = useState<Clef>(CLEFS[counts.indexOf(Math.max(...counts))]);
  const [sel, setSel] = useState<number | null>(null);
  const b = CLEF_BOTTOM[clef], ds = Array.from({ length: 21 }, (_, i) => b - 6 + i);
  const score = useMemo<Score>(() => ({
    clef, description: `Mastery of each ${clef} clef note; details in the list below`,
    measures: [ds.slice(0, 11), ds.slice(11)].map((part) => ({ notes: part.map((d) => { const l = levelOf(items[noteSkill(clef, d)]); return { keys: [fromDia(d)], dur: 'q' as const, color: l < 0 ? 'var(--edge)' : heat(l) }; }) })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }), [clef, items]);
  const x = sel === null ? undefined : items[noteSkill(clef, sel)];
  return (
    <section className="mt-8">
      <h2 className="mb-3 text-2xl">Note map</h2>
      <div className="card p-4">
        <div className="mb-3 max-w-md"><Segmented label="Clef" value={clef} onChange={(c) => { setClef(c); setSel(null); }} options={CLEFS.map((c) => ({ v: c, t: CLEF_NAME[c] }))} /></div>
        <ScoreView score={score} maxScale={1.25} minScale={0.72} />
        <div className="mt-3 grid grid-cols-7 gap-1 sm:gap-1.5 sm:grid-cols-11 lg:grid-cols-[repeat(21,minmax(0,1fr))]">
          {ds.map((d) => { const l = levelOf(items[noteSkill(clef, d)]); return (
            <button key={d} type="button" onClick={() => setSel(d)} onPointerEnter={(e) => e.pointerType === 'mouse' && setSel(d)} onFocus={() => setSel(d)} aria-label={`${nameOct(fromDia(d))}: ${l < 0 ? 'not tried' : LEVELS[l]}`}
              className={`min-h-11 min-w-0 rounded-lg border text-sm font-bold ${sel === d ? 'border-ink ring-1 ring-ink' : 'border-edge'} ${l < 0 ? 'border-dashed text-mute' : l >= 2 ? 'text-card' : 'text-ink'}`} style={{ background: heat(l) }}>{nameOct(fromDia(d))}</button>); })}
        </div>
        <p className="mt-3 min-h-6 text-sm" aria-live="polite">{sel === null ? <span className="text-mute">Select a note for details.</span> : <><b>{nameOct(fromDia(sel))}</b>: {x ? `${LEVELS[levelOf(x)].toLowerCase()}, ${x.ok} of ${x.n} right, ${x.ms} ms on average` : 'not tried yet'}</>}</p>
        <ul className="mt-2 flex flex-wrap gap-4 text-sm text-mute"><li className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded border border-dashed border-edge" />Not tried</li>{LEVELS.map((t, i) => <li key={t} className="flex items-center gap-1.5"><span className="h-3.5 w-3.5 rounded" style={{ background: heat(i) }} />{t}</li>)}</ul>
      </div>
    </section>
  );
}

function Activity() {
  const days = useStore((s) => s.days);
  const list = Array.from({ length: 14 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 13 + i); return { d, v: days[dayKey(d)] }; });
  const [sel, setSel] = useState(13), max = Math.max(10, ...list.map((x) => x.v?.n ?? 0)), cur = list[sel];
  return (
    <section className="mt-8"><h2 className="mb-3 text-2xl">Answers per day</h2>
      <div className="card p-4">
        <p className="mb-3 text-sm" aria-live="polite"><b>{cur.d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}</b>: {cur.v?.n ? `${cur.v.n} answers, ${Math.round((100 * cur.v.ok) / cur.v.n)}% right` : 'no practice'}</p>
        <div className="flex h-32 items-end gap-0.5 border-b border-edge">
          {list.map((x, i) => <button key={i} type="button" aria-label={`${x.d.toLocaleDateString()}: ${x.v?.n ?? 0} answers`} onClick={() => setSel(i)} onFocus={() => setSel(i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setSel(i)} className="flex h-full flex-1 items-end justify-center">
            <span className={`w-full max-w-7 rounded-t bg-accent ${sel === i ? '' : 'opacity-60'}`} style={{ height: `${((x.v?.n ?? 0) / max) * 100}%` }} /></button>)}
        </div>
        <div className="mt-1 flex justify-between text-xs text-mute"><span>{list[0].d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</span><span>Today</span></div>
      </div></section>
  );
}
