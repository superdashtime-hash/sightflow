import { useMemo, useState } from 'react';
import ScoreView from '../components/ScoreView';
import { Btn, Chip, Icon, LinkBtn, Page, Segmented } from '../components/ui';
import { instrumentOf, type Fretted } from '../music/instruments';
import { PRESETS, presetsFor, weakSkills } from '../music/presets';
import { TYPE_NAME, makeQuestion, type DrillCfg, type DrillType } from '../music/questions';
import { METER_IDS, RHYTHM_TAGS, allowedCells, genRhythm, type RhythmCfg } from '../music/rhythm';
import { CLEFS, CLEF_NAME, keyName, type Clef } from '../music/theory';
import { getState, setState, useStore, type CustomDrill, type Mode } from '../store';

const MODES: { v: Mode; t: string; d: string }[] = [{ v: 'lesson', t: 'Practice', d: 'A short set that brings back what you miss.' }, { v: 'sprint', t: '60 s sprint', d: 'As many right answers as you can in a minute.' }, { v: 'lives', t: '3 lives', d: 'Keep going until your third miss.' }];
let lastMode: Mode = 'lesson', lastGroup = ''; // kept while the app is open

export default function Practice() {
  const s = useStore((x) => x), [mode, setMode] = useState<Mode>(lastMode), [only, setOnly] = useState(lastGroup);
  lastMode = mode; lastGroup = only;
  const weak = weakSkills(s).length, tail = mode === 'lesson' ? '' : `/${mode}`;
  const all = [...presetsFor(instrumentOf(s.profile.instrument)), ...PRESETS], groups = [...new Set(all.map((p) => p.group))];
  const active = groups.includes(only) ? only : '';
  const best = (id: string) => mode !== 'lesson' && s.best[`${mode}:${id}`] !== undefined && <span className="mt-1 block text-sm font-bold text-accent">Best: {s.best[`${mode}:${id}`]}</span>;
  return (
    <Page title="Practice" lead="Drills start small, add material as you improve, and bring back what you miss." action={<LinkBtn href="#/build">Build a drill</LinkBtn>}>
      <div className="mb-6 grid gap-3 md:grid-cols-2">
        <a href="#/flow" className="key flex items-center gap-4 p-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent text-on-accent"><Icon name="flow" size={26} /></span><span><b className="block text-lg">Flow</b><span className="text-mute">Name notes on a moving staff</span></span></a>
        {weak >= 3 ? <a href="#/play/weak" className="key flex items-center gap-4 border-[#c9a21a]! bg-mark! p-4 text-[#161a26]"><span className="flex-1"><b className="block text-lg">Fix my weak spots</b>{weak} things you miss most, in one drill</span></a>
          : <a href="#/play/today" className="key flex items-center gap-4 p-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-accent text-on-accent"><Icon name="practice" size={26} /></span><span><b className="block text-lg">Today's practice</b><span className="text-mute">A mix chosen for you</span></span></a>}
      </div>
      <div className="mb-5 max-w-lg"><Segmented label="How to play" value={mode} onChange={setMode} options={MODES} /><p className="mt-1.5 text-sm text-mute">{MODES.find((m) => m.v === mode)!.d}</p></div>
      <div className="chips mb-6" role="group" aria-label="Show">{['', ...groups].map((g) => <button key={g} type="button" aria-pressed={active === g} onClick={() => setOnly(g)} className={`min-h-11 shrink-0 rounded-xl border px-3.5 text-sm font-semibold whitespace-nowrap ${active === g ? 'border-accent bg-accent-soft text-accent' : 'border-edge bg-card'}`}>{g || 'All drills'}</button>)}</div>
      {s.drills.length > 0 && !active && <section className="mb-8"><h2 className="mb-3 text-2xl">Your drills</h2><ul className="grid gap-2.5 sm:grid-cols-2">
        {s.drills.map((d) => <li key={d.id} className="flex gap-2">
          <a href={d.kind === 'read' ? `#/play/${d.id}${tail}` : `#/rhythm/${d.id}`} className="key min-w-0 flex-1 px-4 py-3"><b className="block truncate">{d.name}</b><span className="text-sm text-mute">{describe(d)}</span>{best(d.id)}</a>
          <Btn aria-label={`Delete ${d.name}`} onClick={() => { if (confirm(`Delete "${d.name}"?`)) setState((x) => ({ ...x, drills: x.drills.filter((y) => y.id !== d.id) })); }}>Delete</Btn>
        </li>)}</ul></section>}
      {groups.filter((g) => !active || g === active).map((g) => <section key={g} className="mb-8"><h2 className="mb-3 text-2xl">{g}</h2>
        <ul className="stagger grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">{all.filter((p) => p.group === g).map((p) => <li key={p.id}><a href={`#/play/${p.id}${tail}`} className="key block h-full px-4 py-3"><b className="block">{p.name}</b><span className="text-sm text-mute">{p.sub}</span>{best(p.id)}</a></li>)}</ul></section>)}
    </Page>
  );
}
const describe = (d: CustomDrill) => d.kind === 'rhythm' ? `${d.cfg.meter}, ${d.cfg.bpm} BPM, ${d.cfg.bars} bars` : `${d.cfg.types.map((t) => TYPE_NAME[t]).slice(0, 2).join(', ')}${d.cfg.types.length > 2 ? ` +${d.cfg.types.length - 2}` : ''}, ${d.length} questions`;

const PITCHED: DrillType[] = ['notes', 'accidentals', 'landmarks', 'place', 'intervals', 'quality', 'keys', 'chords', 'scales', 'inversions', 'roman', 'enharm', 'solfege', 'ear', 'melody'];
const TOPICS: [string, DrillType[]][] = [
  ['Notes', ['notes', 'accidentals', 'landmarks', 'place', 'intervals', 'quality', 'enharm', 'concert']], ['Keys and harmony', ['keys', 'scales', 'solfege', 'chords', 'inversions', 'roman', 'cadence', 'symbols7', 'nashville']],
  ['Ear', ['ear', 'earchord', 'melody']], ['Instrument', ['tab', 'fretboard', 'chordbox', 'valves', 'slide', 'bowed', 'drums', 'rudiments']],
  ['Reading the page', ['values', 'meter', 'dynamics', 'articulation', 'ornaments', 'bowing', 'tempo', 'terms', 'navigation', 'roadmap']],
];
const FRETS: { v: Fretted; t: string }[] = [{ v: 'guitar', t: 'Guitar' }, { v: 'bass', t: 'Bass' }, { v: 'ukulele', t: 'Ukulele' }, { v: 'mandolin', t: 'Mandolin' }, { v: 'banjo', t: 'Banjo' }];
export function Builder({ start }: { start: 'read' | 'rhythm' }) {
  const [kind, setKind] = useState(start);
  const [name, setName] = useState('');
  const [length, setLength] = useState(10);
  const [c, setC] = useState<DrillCfg>({ types: ['notes'], clefs: ['treble', 'bass'], range: 'ledger', key: -3, shape: 'single', adaptive: false, instrument: instrumentOf(getState().profile.instrument).fretted ?? 'guitar', ins: getState().profile.instrument });
  const [r, setR] = useState<RhythmCfg>({ meter: '4/4', tags: ['syncopation', 'sixteenths'], bpm: 90, bars: 2 });
  const toggle = <T,>(a: T[], x: T, min = 0) => (a.includes(x) ? (a.length > min ? a.filter((y) => y !== x) : a) : [...a, x]);
  const has = (...t: DrillType[]) => t.some((x) => c.types.includes(x));
  const auto = kind === 'rhythm'
    ? `${r.tags.length ? RHYTHM_TAGS.filter((t) => r.tags.includes(t.id)).map((t) => t.name).join(' + ') : 'Basic beats'} in ${r.meter} at ${r.bpm}`
    : `${c.types.length > 2 ? 'Mixed drill' : c.types.map((t) => TYPE_NAME[t]).join(' + ')}${has(...PITCHED) ? `, ${c.grand ? 'grand staff' : c.clefs.map((x) => CLEF_NAME[x].toLowerCase()).join(' + ')}${c.range === 'ledger' && has('notes', 'accidentals', 'place') ? ' ledger lines' : ''}` : ''}${c.key !== 0 && has('notes', 'accidentals', 'nashville', 'roman', 'cadence', 'solfege', 'melody') ? `, ${c.key === 'any' ? 'any key' : keyName(c.key)}` : ''}`;
  const sample = useMemo(() => {
    if (kind === 'rhythm') return { clef: 'rhythm' as const, time: r.meter, measures: genRhythm(r, () => 1).measures };
    for (let i = 0; i < 12; i++) { const q = makeQuestion(c, { items: {}, recent: [] }); if (q.score) return q.score; }
    return null;
  }, [kind, c, r]);
  const save = () => {
    const base = { id: `c${Date.now().toString(36)}`, name: name.trim() || auto, length };
    const d: CustomDrill = kind === 'read' ? { ...base, kind, cfg: c } : { ...base, kind, cfg: r };
    setState((s) => ({ ...s, drills: [d, ...s.drills] }));
    location.hash = `#/${kind === 'read' ? 'play' : 'rhythm'}/${d.id}`;
  };
  const row = (label: string, node: React.ReactNode, hint?: string) => <fieldset className="mb-6"><legend className="mb-2 font-bold">{label}</legend>{hint && <p className="mb-2 text-sm text-mute">{hint}</p>}{node}</fieldset>;
  return (
    <Page title="Build a drill" lead="Choose exactly what to work on. Drills are saved on this device and included in backups.">
      <div className="grid gap-8 md:grid-cols-[1fr_20rem]">
        <div>
          <div className="mb-6 max-w-sm"><Segmented label="Kind of drill" value={kind} onChange={setKind} options={[{ v: 'read', t: 'Reading' }, { v: 'rhythm', t: 'Rhythm tapping' }]} /></div>
          {kind === 'read' ? <>
            {row('What to practice', <div className="grid gap-4">{TOPICS.map(([title, ts]) => <div key={title}><p className="mb-1.5 text-sm font-semibold text-mute">{title}</p><div className="flex flex-wrap gap-2">{ts.map((t) => <Chip key={t} on={c.types.includes(t)} onClick={() => setC({ ...c, types: toggle(c.types, t, 1) })}>{TYPE_NAME[t]}</Chip>)}</div></div>)}</div>, 'Pick several to mix them.')}
            {has(...PITCHED) && row('Clefs', <div className="flex flex-wrap gap-2">
              {CLEFS.map((x) => <Chip key={x} on={!c.grand && c.clefs.includes(x)} onClick={() => setC({ ...c, grand: false, clefs: c.grand ? [x] : toggle<Clef>(c.clefs, x, 1) })}>{CLEF_NAME[x]}</Chip>)}
              <Chip on={!!c.grand} onClick={() => setC({ ...c, grand: !c.grand, clefs: ['treble', 'bass'] })}>Grand staff</Chip></div>)}
            {has('notes', 'accidentals', 'place') && row('Range', <Segmented label="Range" value={c.range} onChange={(range) => setC({ ...c, range })} options={[{ v: 'landmarks', t: 'Landmarks' }, { v: 'staff', t: 'On staff' }, { v: 'ledger', t: 'Ledger' }, { v: 'all', t: 'All' }]} />)}
            {has('notes', 'accidentals', 'nashville', 'roman', 'cadence', 'solfege', 'melody') && row('Key', <select aria-label="Key" className="field w-full max-w-xs" value={c.key} onChange={(e) => setC({ ...c, key: e.target.value === 'any' ? 'any' : +e.target.value })}><option value="any">Any key</option>{Array.from({ length: 15 }, (_, i) => i - 7).map((f) => <option key={f} value={f}>{keyName(f)}</option>)}</select>)}
            {has('notes', 'tab') && row('Show', <div className="max-w-sm"><Segmented label="Show" value={c.shape} onChange={(shape) => setC({ ...c, shape })} options={[{ v: 'single', t: 'One note' }, { v: 'measure', t: 'A whole measure' }]} /></div>)}
            {has('tab', 'fretboard', 'chordbox') && row('Fretted instrument', <div className="flex flex-wrap gap-2">{FRETS.map((f) => <Chip key={f.v} on={c.instrument === f.v} onClick={() => setC({ ...c, instrument: f.v })}>{f.t}</Chip>)}</div>)}
            <div className="mb-6 flex flex-wrap gap-2">
              {has('accidentals') && <Chip on={!!c.doubles} onClick={() => setC({ ...c, doubles: !c.doubles })}>Double sharps and flats</Chip>}
              <Chip on={!!c.adaptive} onClick={() => setC({ ...c, adaptive: !c.adaptive })}>Start small and build up</Chip>
            </div>
            {row('Questions', <div className="max-w-xs"><Segmented label="Questions" value={length} onChange={setLength} options={[5, 10, 20, 40].map((v) => ({ v, t: v }))} /></div>)}
          </> : <>
            {row('Time signature', <div className="flex flex-wrap gap-2">{METER_IDS.map((m) => <Chip key={m} on={r.meter === m} onClick={() => setR({ ...r, meter: m })}>{m}</Chip>)}</div>)}
            {row('Rhythms', <><div className="flex flex-wrap gap-2">{RHYTHM_TAGS.map((t) => <Chip key={t.id} on={r.tags.includes(t.id)} onClick={() => setR({ ...r, tags: toggle(r.tags, t.id) })}>{t.name}</Chip>)}</div>
              <p className="mt-2 text-sm text-mute">Uses: {allowedCells(r).map((x) => x.name.toLowerCase()).join(', ')}.</p></>)}
            {row(`Tempo: ${r.bpm} BPM`, <input aria-label="Tempo" type="range" min={40} max={180} value={r.bpm} onChange={(e) => setR({ ...r, bpm: +e.target.value })} className="h-11 w-full max-w-sm accent-[var(--accent)]" />)}
            {row('Bars', <div className="max-w-xs"><Segmented label="Bars" value={r.bars} onChange={(bars) => setR({ ...r, bars })} options={[1, 2, 4, 8].map((v) => ({ v, t: v }))} /></div>)}
          </>}
        </div>
        <aside className="md:sticky md:top-6 md:self-start">
          <div className="card p-4">
            <p className="mb-2 text-sm font-semibold text-mute">Example</p>
            <div className="grid min-h-40 place-items-center">{sample ? <ScoreView score={sample} maxScale={1.3} minScale={0.8} /> : <p className="text-mute">This drill starts from a note name.</p>}</div>
            <label className="mt-3 block text-sm font-semibold">Name<input className="field mt-1 w-full font-normal" maxLength={60} value={name} placeholder={auto} onChange={(e) => setName(e.target.value)} /></label>
            <Btn main className="mt-4 w-full" onClick={save}>Save and start</Btn>
          </div>
        </aside>
      </div>
    </Page>
  );
}
