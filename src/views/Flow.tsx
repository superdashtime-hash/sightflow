import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useMidi } from '../audio/midi';
import { audio, playNotes } from '../audio/synth';
import { Burst, Confetti, CountUp, Ring } from '../components/Fx';
import PitchPad from '../components/PitchPad';
import ScoreView, { type ScoreLayout } from '../components/ScoreView';
import { Btn, Icon, LinkBtn, Segmented } from '../components/ui';
import { instrumentOf, spanOf } from '../music/instruments';
import { matches, noteSkill, positions } from '../music/questions';
import type { Score } from '../music/score';
import { CLEFS, CLEF_NAME, dia, fromDia, keyAcc, keyName, midi, nameOf, type Clef, type Pitch } from '../music/theory';
import { addXp, getState, record, saveBest, useStore } from '../store';

const LEN = 32, SPEEDS = [{ v: 24, t: 'Slow' }, { v: 36, t: 'Medium' }, { v: 54, t: 'Fast' }, { v: 80, t: 'Presto' }];
const KEYS = [0, 1, -1, 2, -2, 3, -3];

export function flowLine(key: number, pool: number[], rng: () => number = Math.random): Pitch[] {
  const list = [...pool].sort((a, b) => a - b), out: number[] = [Math.floor(list.length / 2)];
  while (out.length < LEN) {
    const jump = [1, -1, 1, -1, 2, -2, 1, -1, 3, -3, 4, -4][Math.floor(rng() * 12)], x = out[out.length - 1] + jump;
    if (x >= 0 && x < list.length) out.push(x);
  }
  return out.map((i) => { const p = fromDia(list[i]); p.a = keyAcc(key, p.l); return p; });
}

export default function Flow() {
  const s = getState(), ins = instrumentOf(s.profile.instrument);
  const [clef, setClef] = useState<Clef>(ins.clefs[0]), [speed, setSpeed] = useState(s.profile.level === 2 ? 54 : s.profile.level === 1 ? 36 : 24), [key, setKey] = useState(0);
  const [run, setRun] = useState(0), [res, setRes] = useState<{ ok: number; combo: number; was: number } | null>(null);
  const best = useStore((x) => x.best[`flow:${speed}`]);
  const line = useMemo(() => {
    const span = ins.clefs.includes(clef) ? spanOf(ins) : undefined;
    return flowLine(key, positions(clef, s.profile.level ? 'all' : 'staff', span));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clef, key, run]);
  if (run && !res) return <Game key={run} {...{ clef, songKey: key, line, speed }} onEnd={(ok, combo) => { addXp(20); setRes({ ok, combo, was: saveBest(`flow:${speed}`, ok) }); }} />;
  const start = () => { audio(); setRes(null); setRun((n) => n + 1); };
  return (
    <div className="rise mx-auto flex min-h-dvh max-w-2xl flex-col justify-center pt-[max(3.5rem,env(safe-area-inset-top))] pb-6 short:pt-6">
      <a href="#/practice" aria-label="Leave Flow" className="absolute top-3 left-3 grid h-11 w-11 place-items-center rounded-xl text-mute"><Icon name="close" /></a>
      {res ? <>
        {res.ok / LEN >= 0.8 && <Confetti />}
        <div className="mb-8 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
          <Ring value={res.ok / LEN}><b className="block text-3xl"><CountUp to={res.ok} /></b><span className="text-sm text-mute">of {LEN}</span></Ring>
          <div><h1 className="text-3xl md:text-4xl">{res.was && res.ok > res.was ? 'New personal best' : res.ok / LEN >= 0.8 ? 'You kept it flowing' : 'Try a slower speed first'}</h1><p className="mt-2 text-lg">Longest run: <b>{res.combo}</b>. Best at this speed: <b>{Math.max(res.ok, res.was)}</b>.</p></div>
        </div></> : <><h1 className="text-4xl md:text-5xl">Flow</h1><p className="mt-2 mb-6 max-w-prose text-lg text-mute">The staff keeps moving. Name each note before it reaches the line. You can answer early, so look ahead.</p></>}
      <div className="grid gap-5">
        <div><p className="mb-2 font-bold">Speed</p><Segmented label="Speed" value={speed} onChange={setSpeed} options={SPEEDS} />{best !== undefined && !res && <p className="mt-1.5 text-sm text-mute">Your best at this speed: {best} of {LEN}</p>}</div>
        <div><p className="mb-2 font-bold">Clef</p><Segmented label="Clef" value={clef} onChange={setClef} options={CLEFS.map((c) => ({ v: c, t: CLEF_NAME[c] }))} /></div>
        <label className="font-bold">Key<select className="field mt-2 block w-full font-normal" value={key} onChange={(e) => setKey(+e.target.value)}>{KEYS.map((k) => <option key={k} value={k}>{keyName(k)}</option>)}</select></label>
        <div className="flex gap-2.5"><Btn main className="min-h-14 flex-1 text-lg" onClick={start}>{res ? 'Go again' : 'Start'}</Btn>{res && <LinkBtn href="#/practice">Done</LinkBtn>}</div>
      </div>
    </div>
  );
}

function Game({ clef, songKey, line, speed, onEnd }: { clef: Clef; songKey: number; line: Pitch[]; speed: number; onEnd: (ok: number, combo: number) => void }) {
  const score = useMemo<Score>(() => ({ clef, key: songKey, measures: Array.from({ length: LEN / 4 }, (_, m) => ({ notes: line.slice(m * 4, m * 4 + 4).map((p) => ({ keys: [p], dur: 'q' as const })), final: m === LEN / 4 - 1 })) }), [clef, songKey, line]);
  const box = useRef<HTMLDivElement>(null), track = useRef<HTMLDivElement>(null), head = useRef<HTMLDivElement>(null), layout = useRef<ScoreLayout | null>(null);
  const at = useRef(0), done = useRef<(boolean | null)[]>(Array(LEN).fill(null)), t0 = useRef(performance.now() + 2600), comboNow = useRef(0), top = useRef(0), seen = useRef(0);
  const [ui, setUi] = useState({ ok: 0, combo: 0, last: '', good: true, n: 0 }), [count, setCount] = useState(3);
  const strict = useStore((s) => s.settings.strictOctave), input = useStore((s) => s.settings.input), midiId = useStore((s) => s.settings.midiId);
  const step = 60000 / speed, end = useRef(onEnd); end.current = onEnd;

  // The clef and key stay put while the notes slide beneath them.
  const pin = useCallback(() => {
    const l = layout.current; if (!l || !head.current) return;
    const vb = l.svg.viewBox.baseVal, w = l.notes[0].x - vb.x - 14, c = l.svg.cloneNode(true) as SVGSVGElement;
    c.setAttribute('viewBox', `${vb.x} ${vb.y} ${w} ${vb.height}`); c.setAttribute('width', String(w * l.scale));
    head.current.replaceChildren(c);
    // Resizing redraws the staff, so color answered notes again.
    done.current.forEach((ok, i) => { if (ok !== null) l.notes[i].els.forEach((e) => e.classList.add(ok ? 'note-ok' : 'note-bad')); });
  }, []);
  useLayoutEffect(pin, [pin]); // the staff draws before this container exists
  const mark = useCallback((ok: boolean, ms: number | null) => {
    const i = at.current; if (i >= LEN) return;
    done.current[i] = ok; at.current++;
    layout.current?.notes[i].els.forEach((e) => { e.classList.remove('note-now'); e.classList.add(ok ? 'note-ok' : 'note-bad'); });
    comboNow.current = ok ? comboNow.current + 1 : 0; top.current = Math.max(top.current, comboNow.current);
    record([noteSkill(clef, dia(line[i]))], ok, ms, ok ? 4 : 0);
    if (ok) playNotes([midi(line[i])]);
    seen.current = performance.now();
    setUi((u) => ({ ok: u.ok + (ok ? 1 : 0), combo: comboNow.current, last: ok ? nameOf(line[i]) : `That was ${nameOf(line[i])}`, good: ok, n: u.n + 1 }));
  }, [clef, line]);
  useLayoutEffect(() => {
    let raf = 0, over = false;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const f = () => {
      const l = layout.current, now = performance.now(), pos = (now - t0.current) / step; // note index at the line
      setCount(Math.max(0, Math.ceil((t0.current - now) / 850)));
      if (l && box.current && track.current) {
        const line = box.current.clientWidth * (box.current.clientWidth < 700 ? 0.42 : 0.34), n = l.notes, vb = l.svg.viewBox.baseVal.x;
        const drawn = (i: number) => (n[i].x - vb) * l.scale;
        const q = calm ? Math.floor(pos) : pos, i = Math.max(0, Math.min(LEN - 1, Math.floor(q))), k = Math.max(0, Math.min(1, q - i));
        const x = q < 0 ? drawn(0) + q * (drawn(1) - drawn(0)) : drawn(i) + (i < LEN - 1 ? (drawn(i + 1) - drawn(i)) * k : 40 * k);
        track.current.style.transform = `translate3d(${line - x}px,0,0)`;
        if (at.current < LEN) n[at.current].els.forEach((e) => e.classList.add('note-now'));
      }
      if (at.current < LEN && pos > at.current + 0.35) mark(false, null);
      if (at.current >= LEN && !over && now - seen.current > 900) { over = true; end.current(done.current.filter(Boolean).length, top.current); return; }
      raf = requestAnimationFrame(f);
    };
    raf = requestAnimationFrame(f);
    return () => cancelAnimationFrame(raf);
  }, [step, mark]);
  const answer = (g: { midi: number } | { l: number; a: number }) => {
    const now = performance.now(); if (at.current >= LEN || now < t0.current - 900) return;
    mark(matches(line[at.current], g, strict), Math.min(step, seen.current ? now - seen.current : step));
  };
  const heard = (m: number) => answer({ midi: m + getState().settings.transpose });
  const heardRef = useRef(heard); heardRef.current = heard;
  const midiState = useMidi(input === 'midi', midiId, (m) => heardRef.current(m));
  return (
    <div className="drill flow-game safe-top">
      <header className="flex items-center gap-3 py-3 short:py-1">
        <a href="#/practice" aria-label="Leave Flow" className="-ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute"><Icon name="close" /></a>
        <b className="flex-1">Flow</b>
        {ui.combo >= 3 && <span key={ui.combo} className="pop rounded-md bg-mark px-1.5 py-0.5 text-sm font-bold text-[#161a26]">{ui.combo} in a row</span>}
        <span className="text-sm font-bold tabular-nums text-mute">{ui.ok} right, {LEN - ui.n} left</span>
      </header>
      <div className="drill-stage">
        <div ref={box} className={`flow card relative overflow-hidden ${ui.good ? '' : 'flow-miss'}`}>
          <div ref={track} className="flow-track"><ScoreView score={score} strip maxScale={1.7} layoutRef={layout} onDraw={pin} /></div>
          <div ref={head} aria-hidden="true" className="flow-head score" />
          <div aria-hidden="true" className="flow-line" />
          {count > 0 && <div key={`count${count}`} className="pop absolute inset-0 z-10 grid place-items-center font-display text-7xl font-bold text-accent">{count}</div>}
          {ui.combo > 0 && ui.combo % 8 === 0 && <Burst key={`burst${ui.n}`} big />}
        </div>
        <p className={`mt-3 min-h-8 text-center text-xl font-bold ${ui.good ? 'text-ok' : 'text-bad'}`} aria-live="polite">{count > 0 ? <span className="text-mute">Get ready</span> : ui.last}</p>
      </div>
      <div className="drill-pad"><PitchPad clef={clef} accidentals={songKey !== 0} disabled={false} midi={midiState} onAnswer={answer} heard={heard} /></div>
    </div>
  );
}
