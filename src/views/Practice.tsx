import { useMemo, useState } from 'react';
import ScoreView from '../components/ScoreView';
import { Btn, Chip, LinkBtn, Page, Segmented } from '../components/ui';
import { PRESETS, weakSkills } from '../music/presets';
import { TYPE_NAME, makeQuestion, type DrillCfg, type DrillType } from '../music/questions';
import { METER_IDS, RHYTHM_TAGS, allowedCells, genRhythm, type RhythmCfg } from '../music/rhythm';
import { CLEFS, CLEF_NAME, keyName, type Clef } from '../music/theory';
import { setState, useStore, type CustomDrill } from '../store';

export default function Practice() {
  const s = useStore((x) => x);
  const weak = weakSkills(s).length;
  const groups = [...new Set(PRESETS.map((p) => p.group))];
  return (
    <Page title="Practice" lead="Every drill adapts: it starts small, adds material as you improve, and brings back what you miss." action={<LinkBtn main href="#/build">Build a drill</LinkBtn>}>
      {weak >= 3 && <a href="#/play/weak" className="key mb-8 flex items-center gap-4 border-[#c9a21a]! bg-mark! p-4 text-[#161a26]"><span className="flex-1"><b className="block text-lg">Fix my weak spots</b>{weak} things you miss most, in one drill</span></a>}
      {s.drills.length > 0 && <section className="mb-8"><h2 className="mb-3 text-2xl">Your drills</h2><ul className="grid gap-2.5 sm:grid-cols-2">
        {s.drills.map((d) => <li key={d.id} className="flex gap-2">
          <a href={`#/${d.kind === 'read' ? 'play' : 'rhythm'}/${d.id}`} className="key min-w-0 flex-1 px-4 py-3"><b className="block truncate">{d.name}</b><span className="text-sm text-mute">{describe(d)}</span></a>
          <Btn aria-label={`Delete ${d.name}`} onClick={() => { if (confirm(`Delete "${d.name}"?`)) setState((x) => ({ ...x, drills: x.drills.filter((y) => y.id !== d.id) })); }}>Delete</Btn>
        </li>)}</ul></section>}
      {groups.map((g) => <section key={g} className="mb-8"><h2 className="mb-3 text-2xl">{g}</h2>
        <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">{PRESETS.filter((p) => p.group === g).map((p) => <li key={p.id}><a href={`#/play/${p.id}`} className="key block h-full px-4 py-3"><b className="block">{p.name}</b><span className="text-sm text-mute">{p.sub}</span></a></li>)}</ul></section>)}
    </Page>
  );
}
const describe = (d: CustomDrill) => d.kind === 'rhythm' ? `${d.cfg.meter}, ${d.cfg.bpm} BPM, ${d.cfg.bars} bars` : `${d.cfg.types.map((t) => TYPE_NAME[t]).slice(0, 2).join(', ')}${d.cfg.types.length > 2 ? ` +${d.cfg.types.length - 2}` : ''}, ${d.length} questions`;

const PITCHED: DrillType[] = ['notes', 'accidentals', 'landmarks', 'place', 'intervals', 'quality', 'keys', 'chords'];
export function Builder({ start }: { start: 'read' | 'rhythm' }) {
  const [kind, setKind] = useState(start);
  const [name, setName] = useState('');
  const [length, setLength] = useState(10);
  const [c, setC] = useState<DrillCfg>({ types: ['notes'], clefs: ['treble', 'bass'], range: 'ledger', key: -3, shape: 'single', adaptive: false, instrument: 'guitar' });
  const [r, setR] = useState<RhythmCfg>({ meter: '4/4', tags: ['syncopation', 'sixteenths'], bpm: 90, bars: 2 });
  const toggle = <T,>(a: T[], x: T, min = 0) => (a.includes(x) ? (a.length > min ? a.filter((y) => y !== x) : a) : [...a, x]);
  const has = (...t: DrillType[]) => t.some((x) => c.types.includes(x));
  const auto = kind === 'rhythm'
    ? `${r.tags.length ? RHYTHM_TAGS.filter((t) => r.tags.includes(t.id)).map((t) => t.name).join(' + ') : 'Basic beats'} in ${r.meter} at ${r.bpm}`
    : `${c.types.length > 2 ? 'Mixed drill' : c.types.map((t) => TYPE_NAME[t]).join(' + ')}${has(...PITCHED) ? `, ${c.grand ? 'grand staff' : c.clefs.map((x) => CLEF_NAME[x].toLowerCase()).join(' + ')}${c.range === 'ledger' && has('notes', 'accidentals', 'place') ? ' ledger lines' : ''}` : ''}${c.key !== 0 && has('notes', 'accidentals', 'nashville') ? `, ${c.key === 'any' ? 'any key' : keyName(c.key)}` : ''}`;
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
            {row('What to practice', <div className="flex flex-wrap gap-2">{(Object.keys(TYPE_NAME) as DrillType[]).map((t) => <Chip key={t} on={c.types.includes(t)} onClick={() => setC({ ...c, types: toggle(c.types, t, 1) })}>{TYPE_NAME[t]}</Chip>)}</div>, 'Pick several to mix them.')}
            {has(...PITCHED) && row('Clefs', <div className="flex flex-wrap gap-2">
              {CLEFS.map((x) => <Chip key={x} on={!c.grand && c.clefs.includes(x)} onClick={() => setC({ ...c, grand: false, clefs: c.grand ? [x] : toggle<Clef>(c.clefs, x, 1) })}>{CLEF_NAME[x]}</Chip>)}
              <Chip on={!!c.grand} onClick={() => setC({ ...c, grand: !c.grand, clefs: ['treble', 'bass'] })}>Grand staff</Chip></div>)}
            {has('notes', 'accidentals', 'place') && row('Range', <Segmented label="Range" value={c.range} onChange={(range) => setC({ ...c, range })} options={[{ v: 'landmarks', t: 'Landmarks' }, { v: 'staff', t: 'On staff' }, { v: 'ledger', t: 'Ledger' }, { v: 'all', t: 'All' }]} />)}
            {has('notes', 'accidentals', 'nashville') && row('Key', <select aria-label="Key" className="field w-full max-w-xs" value={c.key} onChange={(e) => setC({ ...c, key: e.target.value === 'any' ? 'any' : +e.target.value })}><option value="any">Any key</option>{Array.from({ length: 15 }, (_, i) => i - 7).map((f) => <option key={f} value={f}>{keyName(f)}</option>)}</select>)}
            {has('notes', 'tab') && row('Show', <div className="max-w-sm"><Segmented label="Show" value={c.shape} onChange={(shape) => setC({ ...c, shape })} options={[{ v: 'single', t: 'One note' }, { v: 'measure', t: 'A whole measure' }]} /></div>)}
            {has('tab') && row('TAB instrument', <div className="max-w-sm"><Segmented label="TAB instrument" value={c.instrument ?? 'guitar'} onChange={(instrument) => setC({ ...c, instrument })} options={[{ v: 'guitar', t: 'Guitar' }, { v: 'bass', t: 'Bass' }]} /></div>)}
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
