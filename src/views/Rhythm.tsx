import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useMidi } from '../audio/midi';
import { audio, bus, click, tone } from '../audio/synth';
import { Confetti, CountUp } from '../components/Fx';
import ScoreView, { type ScoreLayout } from '../components/ScoreView';
import { Btn, Icon, Page } from '../components/ui';
import { weight } from '../engine/srs';
import { METERS, beatStarts, cellById, genRhythm, judge, type RhythmCfg, type RhythmPattern, type TapResult } from '../music/rhythm';
import { RHYTHM_PRESETS } from '../music/presets';
import { paint, type Score } from '../music/score';
import { getState, record, updateSettings, useStore } from '../store';

export function RhythmHub() {
  const drills = useStore((s) => s.drills);
  const mine = drills.filter((d) => d.kind === 'rhythm');
  const row = (href: string, name: string, sub: string, cfg: RhythmCfg) => (
    <a key={href} href={href} className="key flex min-h-16 items-center gap-4 px-4 py-3">
      <span className="w-14 text-center font-display text-2xl leading-none font-bold">{cfg.meter.split("/").map((x, i) => <span key={i} className="block">{x}</span>)}</span>
      <span className="min-w-0 flex-1"><b className="block">{name}</b><span className="text-sm text-mute">{sub}</span></span>
      <span className="text-sm whitespace-nowrap text-mute">{cfg.bpm} BPM</span>
    </a>
  );
  return (
    <Page title="Rhythm tapper" lead="Listen to one bar of clicks, then tap the rhythm you see. Use the spacebar, the tap pad or a MIDI key." action={<a className="key inline-flex min-h-12 items-center px-5 font-semibold" href="#/build/rhythm">Build your own</a>}>
      {mine.length > 0 && <><h2 className="mb-3 text-2xl">Your drills</h2><div className="mb-8 grid gap-3 sm:grid-cols-2">{mine.map((d) => row(`#/rhythm/${d.id}`, d.name, `${d.cfg.bars} bars`, d.cfg as RhythmCfg))}</div></>}
      {[...new Set(RHYTHM_PRESETS.map((p) => p.group))].map((g) => <section key={g} className="mb-8"><h2 className="mb-3 text-2xl">{g}</h2><div className="stagger grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{RHYTHM_PRESETS.filter((p) => p.group === g).map((p) => row(`#/rhythm/${p.id}`, p.name, p.sub, p.cfg))}</div></section>)}
    </Page>
  );
}

const COLORS = { on: 'var(--ok)', early: 'var(--warn)', late: 'var(--warn)', missed: 'var(--bad)' };

export default function RhythmPlay({ name, cfg }: { name: string; cfg: RhythmCfg }) {
  const [bpm, setBpm] = useState(cfg.bpm);
  const make = useCallback(() => genRhythm(cfg, (id) => weight(getState().items[`r:${id}`])), [cfg]);
  const [pat, setPat] = useState<RhythmPattern>(make);
  const [phase, setPhase] = useState<'idle' | 'count' | 'play' | 'done'>('idle');
  const [beat, setBeat] = useState(-1);
  const [flash, setFlash] = useState<{ t: string; c: string } | null>(null);
  const [res, setRes] = useState<{ r: TapResult; taps: number[] } | null>(null);
  const layout = useRef<ScoreLayout | null>(null);
  const arm = useRef<SVGGElement>(null), [rip, setRip] = useState(0);
  const run = useRef<{ t0: number; out: GainNode; raf: number; taps: number[]; demo: boolean } | null>(null);
  const { beats, total: bar } = beatStarts(cfg.meter);
  const compound = METERS[cfg.meter].groups.every((g) => g === 'c');
  const secs = 60 / bpm / (compound ? 72 : 48); // per tick
  const sounded = useMemo(() => pat.onsets.filter((o) => !o.rest), [pat]);
  const expected = useMemo(() => sounded.map((o) => o.tick * secs), [sounded, secs]);
  const latency = useStore((s) => s.settings.latency), midiOn = useStore((s) => s.settings.input === 'midi'), midiId = useStore((s) => s.settings.midiId);

  const cleanup = useCallback(() => {
    const r = run.current; run.current = null;
    if (r) { cancelAnimationFrame(r.raf); r.out.disconnect(); }
    layout.current?.svg.querySelector('.cursor')?.remove();
    arm.current?.removeAttribute('transform');
    setBeat(-1); setFlash(null);
  }, []);
  useEffect(() => cleanup, [cleanup]);

  const finish = () => {
    const r = run.current!; const { taps, demo } = r;
    cleanup();
    if (demo) { setPhase('idle'); return; }
    const out = judge(expected, taps);
    pat.cells.forEach((c, ci) => {
      const own = out.hits.filter((h) => sounded[h.onset].cell === ci);
      const stray = out.extras.some((i) => taps[i] >= c.tick * secs && taps[i] < (c.tick + c.len) * secs);
      record([`r:${c.id}`], !stray && own.every((h) => h.verdict === 'on'), null, out.score >= 80 ? 5 : 2);
    });
    setRes({ r: out, taps }); setPhase('done');
  };

  const start = (demo: boolean) => {
    cleanup(); setRes(null);
    const c = audio(), out = bus(), t0 = c.currentTime + 0.15 + bar * secs;
    for (let b = -1; b < cfg.bars; b++) {
      beats.forEach((bt, i) => {
        const at = t0 + (b * bar + bt.t) * secs;
        click(at, i === 0 ? 'accent' : 'beat', out);
        for (let s = 24; s < bt.len; s += 24) click(at + s * secs, 'sub', out);
      });
    }
    if (demo) sounded.forEach((o) => tone(67, t0 + o.tick * secs, Math.min(0.5, o.ticks * secs * 0.8), 0.35, out));
    run.current = { t0, out, raf: 0, taps: [], demo };
    setPhase('count');
    let cur: SVGLineElement | null = null, lastBeat = -99, playing = false;
    const frame = () => {
      const r = run.current; if (!r) return;
      const lag = c.outputLatency || c.baseLatency || 0;
      const t = c.currentTime - lag - t0, tick = t / secs;
      if (t >= 0 && !playing) { playing = true; setPhase('play'); }
      const inBar = ((tick % bar) + bar) % bar;
      const bi = beats.findIndex((x) => inBar >= x.t && inBar < x.t + x.len), id = Math.floor(tick / bar) * 100 + bi;
      if (id !== lastBeat && tick > -bar) { lastBeat = id; setBeat(bi); }
      if (bi >= 0) { const at = Math.floor(tick / bar) * beats.length + bi + (inBar - beats[bi].t) / beats[bi].len; arm.current?.setAttribute('transform', `rotate(${26 * Math.cos(Math.PI * at)} 30 62)`); }
      const l = layout.current;
      if (l && tick >= 0 && tick < pat.total) {
        if (!cur || !cur.isConnected) {
          cur = document.createElementNS('http://www.w3.org/2000/svg', 'line'); cur.setAttribute('class', 'cursor');
          cur.setAttribute('stroke', 'var(--accent)'); cur.setAttribute('stroke-width', '2.5'); cur.setAttribute('stroke-linecap', 'round'); l.svg.appendChild(cur);
        }
        let k = pat.onsets.length - 1; while (k > 0 && pat.onsets[k].tick > tick) k--;
        const a = l.notes[k], b = l.notes[k + 1], o = pat.onsets[k], f = (tick - o.tick) / o.ticks;
        const x1 = b && b.row === a.row ? b.x : l.rows[a.row].end - 6, x = a.x + (x1 - a.x) * f, row = l.rows[a.row];
        cur.setAttribute('x1', String(x)); cur.setAttribute('x2', String(x)); cur.setAttribute('y1', String(row.top - 6)); cur.setAttribute('y2', String(row.bottom + 4));
      }
      if (t > pat.total * secs + 0.22) { finish(); return; }
      r.raf = requestAnimationFrame(frame);
    };
    run.current.raf = requestAnimationFrame(frame);
  };

  const tap = (stamp?: number) => {
    const r = run.current; if (!r || r.demo) return;
    const c = audio(), ago = stamp ? Math.max(0, performance.now() - stamp) / 1000 : 0;
    const t = c.currentTime - ago - (c.outputLatency || c.baseLatency || 0) - getState().settings.latency / 1000 - r.t0;
    if (t < -0.2) return; // still counting in
    r.taps.push(t); setRip((n) => n + 1);
    const d = expected.reduce((best, x) => (Math.abs(t - x) < Math.abs(best) ? t - x : best), Infinity);
    setFlash(Math.abs(d) <= 0.055 ? { t: 'On time', c: 'var(--ok)' } : Math.abs(d) < 0.2 ? { t: d < 0 ? 'Early' : 'Late', c: 'var(--warn)' } : { t: 'Extra tap', c: 'var(--bad)' });
  };
  const tapRef = useRef(tap); tapRef.current = tap;
  useMidi(midiOn, midiId, () => tapRef.current());
  const active = phase === 'count' || phase === 'play';
  const demoing = active && !!run.current?.demo;
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || !active) return;
      e.preventDefault(); if (!e.repeat) tapRef.current(e.timeStamp);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [active]);
  const fresh = () => { cleanup(); setRes(null); setPat(make()); setPhase('idle'); };

  const score: Score = useMemo(() => {
    const s: Score = { clef: 'rhythm', time: cfg.meter, measures: pat.measures, description: `${cfg.bars} bars of rhythm in ${cfg.meter}: ${pat.cells.map((c) => cellById(c.id)?.name).join(', ')}` };
    return res ? paint(s, res.r.hits.map((h) => ({ t: { m: sounded[h.onset].m, n: sounded[h.onset].n }, color: COLORS[h.verdict] }))) : s;
  }, [pat, res, cfg, sounded]);
  const count = (v: string) => res!.r.hits.filter((h) => h.verdict === v).length;
  const bias = res?.r.bias ?? null;

  return (
    <div className="tapper mx-auto flex min-h-dvh max-w-3xl flex-col pb-[max(1.25rem,env(safe-area-inset-bottom))] safe-top">
      <header className="flex items-center gap-2 py-3">
        <a href="#/rhythm" aria-label="Back to rhythm drills" className="-ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute"><Icon name="close" /></a>
        <h1 className="flex-1 text-xl">{name}</h1>
        <div className="flex gap-2" aria-hidden="true">{beats.map((b, i) => <span key={i} className={`h-4 rounded-full ${b.len > 48 ? 'w-6' : 'w-4'} ${beat === i ? (i === 0 ? 'bg-mark ring-2 ring-ink' : 'bg-accent') : 'bg-line'}`} />)}</div>
      </header>
      <div className="tapper-score card px-2 py-6 short:py-1"><ScoreView score={score} layoutRef={layout} maxScale={1.7} minScale={0.95} /></div>

      <div className="tapper-info my-4 min-h-24 short:my-1 short:min-h-0" aria-live="polite">
        {phase === 'idle' && <p className="text-center text-mute">{cfg.meter}: {METERS[cfg.meter].feel}. You get one bar of clicks before you start.</p>}
        {active && <div className="flex items-center justify-center gap-5"><svg viewBox="0 0 60 66" className="h-20 w-18 short:h-14" aria-hidden="true"><path d="M20 4h20l12 58H8z" fill="none" stroke="var(--edge)" strokeWidth="3" strokeLinejoin="round" /><g ref={arm}><line x1="30" y1="62" x2="30" y2="10" stroke="var(--accent)" strokeWidth="3" strokeLinecap="round" /><rect x="24" y="22" width="12" height="9" rx="3" fill="var(--mark)" stroke="var(--ink)" strokeWidth="1.5" /></g></svg>
          <p className="min-w-28 font-display text-3xl font-bold" style={{ color: phase === 'play' ? flash?.c : undefined }}>{phase === 'count' ? (beat < 0 ? 'Ready' : beat + 1) : demoing ? 'Listen' : flash?.t ?? 'Tap'}</p></div>}
        {res && (
          <div className="rise">
            <p className="text-center font-display text-4xl font-bold"><CountUp to={res.r.score} suffix="%" /></p>{res.r.score >= 90 && <Confetti />}
            <p className="mb-3 text-center text-mute">{count('on')} on time, {count('early')} early, {count('late')} late, {count('missed')} missed{res.r.extras.length ? `, ${res.r.extras.length} extra` : ''}{res.r.meanAbs !== null && ` · average ${Math.round(res.r.meanAbs * 1000)} ms off`}</p>
            <Lane res={res} expected={expected} end={pat.total * secs} barSecs={bar * secs} />
            {bias !== null && Math.abs(bias) > 0.035 && count('missed') <= expected.length / 3 && (
              <p className="mt-3 text-center text-sm text-mute">You were {Math.round(Math.abs(bias) * 1000)} ms {bias > 0 ? 'behind' : 'ahead'} on average. Bluetooth headphones can cause this. <button type="button" className="min-h-11 font-semibold text-accent underline" onClick={() => updateSettings({ latency: Math.max(-200, Math.min(300, Math.round(latency + bias * 1000))) })}>Adjust for my device</button></p>
            )}
          </div>
        )}
      </div>

      <div className="tapper-pad mt-auto grid gap-3">
        {active ? (
          <>
            {!demoing && <button type="button" onPointerDown={(e) => { e.preventDefault(); tap(e.timeStamp); }} className="key relative min-h-44 touch-none overflow-hidden text-2xl font-bold short:min-h-28">{rip > 0 && <span key={rip} aria-hidden="true" className="ripple" />}Tap here<span className="mt-1 hidden text-base font-normal text-mute md:block">or press space</span></button>}
            <Btn onClick={() => { cleanup(); setPhase('idle'); }}>Stop</Btn>
          </>
        ) : (
          <>
            <label className="flex items-center gap-3 font-semibold">Tempo<input type="range" min={40} max={180} value={bpm} onChange={(e) => { setBpm(+e.target.value); setRes(null); setPhase('idle'); }} className="h-11 flex-1 accent-[var(--accent)]" /><span className="w-20 text-right tabular-nums">{bpm} BPM</span></label>
            <div className="grid grid-cols-2 gap-2.5">
              <Btn onClick={() => start(true)}>Hear it first</Btn>
              {cfg.pattern ? <Btn onClick={() => { setBpm(Math.min(180, bpm + 8)); setRes(null); }}>8 BPM faster</Btn> : <Btn onClick={fresh}>New rhythm</Btn>}
              <Btn main className="col-span-2 min-h-14 text-lg" onClick={() => start(false)}>{res ? 'Try again' : 'Start tapping'}</Btn>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

/** Where each tap landed against where it belonged. */
function Lane({ res, expected, end, barSecs }: { res: { r: TapResult; taps: number[] }; expected: number[]; end: number; barSecs: number }) {
  const x = (t: number) => 12 + (Math.max(-0.1, t) / end) * 576;
  return (
    <figure>
      <svg viewBox="0 0 600 62" className="w-full" role="img" aria-label="Timeline of written notes above and your taps below">
        {Array.from({ length: Math.round(end / barSecs) + 1 }, (_, i) => <line key={i} x1={x(i * barSecs)} x2={x(i * barSecs)} y1="4" y2="58" stroke="var(--line)" strokeWidth="2" />)}
        {expected.map((t, i) => { const h = res.r.hits[i]; return (
          <g key={i}>{h.delta !== null && <line x1={x(t)} y1="20" x2={x(t + h.delta)} y2="42" stroke="var(--edge)" strokeWidth="2" />}
            <circle cx={x(t)} cy="18" r="6" fill={h.verdict === 'missed' ? 'var(--card)' : COLORS[h.verdict]} stroke={COLORS[h.verdict]} strokeWidth="2.5"><title>{h.verdict === 'missed' ? 'Missed' : `${h.verdict === 'on' ? 'On time' : h.verdict === 'early' ? 'Early' : 'Late'}, ${Math.round(h.delta! * 1000)} ms`}</title></circle></g>); })}
        {res.taps.map((t, i) => (res.r.extras.includes(i) ? <path key={i} d={`M${x(t) - 5} 39l10 10m0-10l-10 10`} stroke="var(--bad)" strokeWidth="2.5" /> : <rect key={i} x={x(t) - 2} y="36" width="4" height="16" rx="2" fill="var(--ink)" />))}
      </svg>
      <figcaption className="text-center text-xs text-mute">Circles are the written notes, bars are your taps. Hollow = missed, × = extra.</figcaption>
    </figure>
  );
}
