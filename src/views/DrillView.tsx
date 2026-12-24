import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { drum, playChords, playNotes } from '../audio/synth';
import { useMidi } from '../audio/midi';
import { Circle, PlaceStaff } from '../components/AnswerPads';
import { ChordBox, Fretboard, Valves } from '../components/Boards';
import { Burst, Confetti, CountUp, Ring } from '../components/Fx';
import PitchPad from '../components/PitchPad';
import ScoreView, { sing, type ScoreLayout } from '../components/ScoreView';
import { Bar, Btn, Icon, LinkBtn } from '../components/ui';
import { makeQuestion, matches, skillLabel, type DrillCfg, type Question } from '../music/questions';
import { paint, type Target } from '../music/score';
import { dia, fromDia, midi as midiOf, mod, nameOct, nameOf } from '../music/theory';
import { addXp, getState, record, saveBest, updateSettings, useStore, type Mode } from '../store';

type Got = { midi: number } | { l: number; a: number };
interface Mark { t: Target; color: string }
interface Tally { ok: boolean; ms: number; skill: string }

export default function DrillView({ title, cfg, length, exit, mode, id, onFinish, finishExtra }: {
  title: string; cfg: DrillCfg; length: number; exit: string; mode?: Mode; id?: string;
  onFinish?: (right: number, total: number) => void;
  finishExtra?: (right: number, total: number) => React.ReactNode;
}) {
  const [round, setRound] = useState(0);
  const [focus, setFocus] = useState<string[] | undefined>(cfg.focus);
  const live = useMemo(() => ({ ...cfg, focus }), [cfg, focus]);
  return <Session key={round} {...{ title, cfg: live, length, exit, mode, id, onFinish, finishExtra }} again={(f) => { setFocus(f); setRound(round + 1); }} />;
}

function Session({ title, cfg, length, exit, mode = 'lesson', id = '', onFinish, finishExtra, again }: Parameters<typeof DrillView>[0] & { again: (focus?: string[]) => void }) {
  const recent = useRef<string[]>([]), retry = useRef<{ q: Question; at: number }[]>([]);
  const next = useCallback((i: number): Question => {
    // A missed question comes back a few cards later, while it is still fresh.
    const r = mode === 'lesson' ? retry.current.findIndex((x) => x.at <= i) : -1;
    if (r >= 0) return retry.current.splice(r, 1)[0].q;
    const q = makeQuestion(cfg, { items: getState().items, recent: recent.current });
    recent.current.push(q.skill);
    return q;
  }, [cfg, mode]);
  const [idx, setIdx] = useState(0);
  const [q, setQ] = useState<Question>(() => next(0));
  const [step, setStep] = useState(0);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [phase, setPhase] = useState<'ask' | 'right' | 'wrong'>('ask');
  const [note, setNote] = useState('');
  const [chosen, setChosen] = useState<number | null>(null);
  const [hits, setHits] = useState<number[]>([]);
  const [tally, setTally] = useState<Tally[]>([]);
  const [perfect, setPerfect] = useState(0); // questions with no mistake
  const [combo, setCombo] = useState(0);
  const [done, setDone] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
  const [spot, setSpot] = useState<{ s: number; f: number } | null>(null), [pressed, setPressed] = useState<string | null>(null);
  const [score, setScore] = useState(0), [lives, setLives] = useState(3);
  const drawn = useRef<ScoreLayout | null>(null), seen = useRef({ shake: 0 }), endRef = useRef(() => {});
  const start = useRef(performance.now()), missed = useRef(false), timer = useRef(0);
  const soundOn = useStore((s) => s.settings.sound);
  const input = useStore((s) => s.settings.input), strict = useStore((s) => s.settings.strictOctave), midiId = useStore((s) => s.settings.midiId), transpose = useStore((s) => s.settings.transpose);
  const pitched = q.answer.kind === 'seq' || q.answer.kind === 'set';

  useEffect(() => {
    const vis = () => { if (!document.hidden) start.current = performance.now(); }; // do not count time away
    document.addEventListener('visibilitychange', vis);
    return () => { document.removeEventListener('visibilitychange', vis); clearTimeout(timer.current); };
  }, []);

  const grade = (ok: boolean, skills: string[]) => {
    const ms = performance.now() - start.current;
    record(skills, ok, ms, ok ? 10 + (ms < 2500 ? 5 : 0) : 1);
    setTally((t) => [...t, { ok, ms, skill: skills[0] }]);
    setCombo((c) => (ok ? c + 1 : 0));
    if (ok) setScore((n) => n + 1); else if (mode === 'lives') setLives((l) => l - 1);
    if (!ok) { missed.current = true; setShakeKey((k) => k + 1); }
    start.current = performance.now();
  };
  const playSound = (x: Question = q) => {
    // These questions already give the sounding pitch.
    const asIs = ['tab', 'fretboard', 'chordbox', 'concert'].includes(x.type), n = drawn.current?.notes.length ?? 0;
    if (x.sound.type === 'notes' && !x.sound.chord && x.sound.midis.length > 1 && n === x.sound.midis.length) sing(drawn.current, x.sound.midis.map((_, i) => i * 0.28));
    if (x.sound.type === 'notes') playNotes(x.sound.midis, x.sound.chord, !asIs); else if (x.sound.type === 'chords') playChords(x.sound.chords); else if (x.sound.type === 'drum') drum(x.sound.id);
  };
  const advance = () => {
    clearTimeout(timer.current);
    const n = idx + 1;
    if (mode === 'lesson' ? n >= length : mode === 'lives' && lives <= 0) {
      setDone(true); addXp(20);
      onFinish?.(perfect, length);
      return;
    }
    missed.current = false;
    setIdx(n); setQ(next(n)); setStep(0); setMarks([]); setPhase('ask'); setNote(''); setChosen(null); setHits([]); setSpot(null); setPressed(null);
    seen.current.shake = shakeKey;
    start.current = performance.now();
  };
  const settle = (okNow: boolean) => {
    if (okNow && !missed.current) {
      setPerfect((p) => p + 1); setPhase('right');
    } else {
      retry.current.push({ q, at: idx + 3 }); setPhase('wrong');
    }
  };
  // Right answers move on by themselves; mistakes wait so there is time to read the hint.
  useEffect(() => {
    if (phase === 'ask' || (phase === 'wrong' && mode === 'lesson')) return;
    const long = q.sound.type === 'chords' || (q.sound.type === 'notes' && q.sound.midis.length > 1) || !!q.reveal;
    timer.current = window.setTimeout(advance, phase === 'wrong' ? 1500 : mode === 'sprint' ? 380 : long ? 1300 : 800);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (phase === 'wrong' && mode === 'lesson' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); advance(); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const answerPitch = (raw: Got) => {
    if (phase !== 'ask' || done) return;
    const got = raw;
    if (q.answer.kind === 'seq') {
      const s = q.answer.steps[step], ok = matches(s.p, got, strict && q.type !== 'tab');
      grade(ok, s.skills);
      playNotes([midiOf(s.p)], false, q.type !== 'tab'); // TAB already names sounding pitch
      setMarks((m) => [...m, { t: s.t, color: ok ? 'var(--ok)' : 'var(--bad)' }]);
      const gotName = 'l' in got ? nameOf(got) : null;
      setNote(ok ? '' : `${gotName && gotName !== nameOf(s.p) ? `Not ${gotName}. ` : ''}This is ${nameOf(s.p)}. ${s.hint}`);
      if (step + 1 < q.answer.steps.length) setStep(step + 1); else settle(ok);
    } else if (q.answer.kind === 'set') {
      const want = q.answer.pitches, i = want.findIndex((p) => matches(p, got, false));
      if (i < 0) {
        grade(false, [q.skill]); playSound(); setHits(want.map((_, k) => k)); setNote(q.explain); settle(false);
      } else if (!hits.includes(i)) {
        const h = [...hits, i]; setHits(h);
        if (h.length === want.length) { grade(true, [q.skill]); if (h.length > 1) playSound(); else playNotes([midiOf(want[i])]); settle(true); } else playNotes([midiOf(want[i])]);
      }
    }
  };
  const choose = (i: number) => {
    if (phase !== 'ask') return;
    const a = q.answer, ok = a.kind === 'choice' ? i === a.correct : a.kind === 'circle' ? i === a.pos : a.kind === 'place' ? i === dia(a.p) : false;
    setChosen(i); grade(ok, [q.skill]); playSound();
    if (!ok) setNote(a.kind === 'place' ? `You placed ${nameOct(fromDia(i))}. ${q.explain}` : q.explain);
    settle(ok);
  };
  const other = (ok: boolean) => { grade(ok, [q.skill]); playSound(); if (!ok) setNote(q.explain); settle(ok); };
  const pressFret = (m: number, s: number, f: number) => { if (phase === 'ask' && q.answer.kind === 'fret') { setSpot({ s, f }); other(m === q.answer.midi); } };
  const pressValves = (c: string) => { if (phase === 'ask' && q.answer.kind === 'valves') { setPressed(c); other(c === q.answer.combo); } };
  // Listening questions play as soon as they appear.
  useEffect(() => { if (q.listen && soundOn) { const t = setTimeout(() => playSound(q), 250); return () => clearTimeout(t); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [q]);
  endRef.current = () => { clearTimeout(timer.current); if (!done) { setDone(true); addXp(20); } };
  const heard = (m: number) => answerPitch({ midi: m + transpose });
  const midi = useMidi(input === 'midi' && pitched && !done, midiId, heard);

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (q.answer.kind === 'choice' && phase === 'ask' && /^[1-4]$/.test(e.key) && +e.key <= q.answer.options.length) choose(+e.key - 1); };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  });

  const shown = useMemo(() => {
    if (!q.score) return null;
    const m = [...marks];
    if (q.answer.kind === 'seq' && phase === 'ask' && q.answer.steps.length > 1) m.push({ t: q.answer.steps[step].t, color: 'var(--accent)' });
    if (q.answer.kind === 'choice' && phase !== 'ask' && q.type === 'chords') m.push({ t: { m: 0, n: 0 }, color: phase === 'right' ? 'var(--ok)' : 'var(--bad)' });
    return paint(q.score, m);
  }, [q, marks, step, phase]);

  if (done) return <Summary {...{ title, tally, perfect, length, exit, again, finishExtra, mode, score, bestKey: `${mode}:${id}` }} />;

  const steps = q.answer.kind === 'seq' ? q.answer.steps : [];
  const lit: Record<number, string> = {};
  if (phase !== 'ask' && steps.length === 1) { const m = midiOf(steps[0].p); lit[strict ? m : mod(m, 12)] = 'var(--ok)'; }
  if (q.answer.kind === 'set') { const ps = q.answer.pitches; hits.forEach((i) => { lit[mod(midiOf(ps[i]), 12)] = phase === 'wrong' ? 'var(--bad)' : 'var(--ok)'; }); }
  const a = q.answer, fast = mode !== 'lesson';

  return (
    <div className="drill safe-top">
      <header className="flex items-center gap-3 py-3 short:py-1">
        <a href={exit} aria-label="Leave drill" className="-ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute"><Icon name="close" /></a>
        {mode === 'sprint' ? <TimeBar onEnd={() => endRef.current()} /> : mode === 'lives' ? <span className="flex flex-1 gap-1.5" role="img" aria-label={`${lives} lives left`}>{[0, 1, 2].map((i) => <span key={i} className={`transition-all duration-300 ${i < lives ? 'text-bad' : 'scale-75 text-line'}`}><Icon name="heart" solid /></span>)}</span>
          : <Bar value={(idx + (phase === 'ask' ? 0 : 1)) / length} label={`${title} progress`} />}
        <span className="min-w-14 text-right text-sm font-bold whitespace-nowrap tabular-nums text-mute">
          {combo >= 3 ? <span key={combo} className="pop inline-block rounded-md bg-mark px-1.5 py-0.5 text-[#161a26]">{combo} in a row</span> : fast ? `${score} right` : `${idx + 1} of ${length}`}</span>
      </header>

      <div className="drill-stage">
        <h1 className="mt-2 mb-3 text-center text-xl md:text-2xl short:my-1 short:text-lg">{q.prompt}</h1>
        <div key={shakeKey} className={`drill-card card relative ${a.kind === 'circle' ? 'compact' : ''} ${phase === 'right' ? 'fx-ok' : shakeKey && note ? 'fx-bad' : ''}`}>
          <div key={idx} className={shakeKey === seen.current.shake ? 'ink-in contents-box' : 'contents-box'}>
            {q.big && <div className="px-4 text-center font-display text-5xl font-bold md:text-6xl short:text-4xl">{q.big}</div>}
            {q.sub && <div className="px-4 text-center font-display text-2xl md:text-3xl">{q.sub}</div>}
            {q.visual && <ChordBox frets={q.visual.frets} />}
            {q.listen && (phase === 'ask' || !q.reveal) && (soundOn
              ? <button type="button" onClick={() => playSound()} className="listen grid h-28 w-28 place-items-center rounded-full bg-accent text-on-accent short:h-20 short:w-20" aria-label="Play it again"><Icon name="sound" size={44} /></button>
              : <div className="p-4 text-center"><p className="mb-3">This drill needs sound, and sound is off.</p><Btn main onClick={() => { updateSettings({ sound: true }); setTimeout(() => playSound(), 60); }}>Turn sound on</Btn></div>)}
            {q.reveal && phase !== 'ask' && <ScoreView score={q.reveal} maxScale={2} />}
            {shown && <ScoreView score={shown} maxScale={2.2} layoutRef={drawn} />}
            {a.kind === 'place' && <PlaceStaff key={idx} clef={a.clef} answer={chosen === null ? null : { want: dia(a.p), got: chosen }} onAnswer={choose} />}
          </div>
          {phase === 'right' && <Burst key={`burst${idx}`} big={combo > 0 && combo % 5 === 0} />}
        </div>
        {steps.length > 1 && (
          <ol className="mt-3 flex justify-center gap-2 short:mt-1.5" aria-label="Your answers">
            {steps.map((s, i) => {
              const m = marks[i];
              return <li key={i} className={`grid h-11 min-w-11 place-items-center rounded-xl border px-2 text-lg font-bold short:h-9 ${m ? `pop ${m.color.includes('ok') ? 'border-ok bg-ok-soft text-ok' : 'border-bad bg-bad-soft text-bad'}` : i === step && phase === 'ask' ? 'border-accent' : 'border-line text-mute'}`}>{m ? nameOf(s.p) : <span className="sr-only">unanswered</span>}</li>;
            })}
          </ol>
        )}
        {a.kind === 'set' && <p className="mt-3 text-center text-lg font-bold" aria-live="polite">{a.pitches.map((p, i) => (hits.includes(i) ? nameOf(p) : '•')).join('  ')}</p>}
      </div>

      <div className="drill-pad">
        <div className={`feedback my-2 text-center ${a.kind === 'circle' ? '' : 'min-h-14'} short:min-h-0`} aria-live="assertive">
          {phase === 'right' && <p className="rise pt-2 text-lg font-bold text-ok">{praise(tally, q)}</p>}
          {note && phase !== 'right' && <p className="rise mx-auto max-w-prose rounded-xl bg-bad-soft px-4 py-2.5 text-left text-ink sm:text-center">{note}</p>}
        </div>
        {phase === 'wrong' && a.kind === 'fret' && <Fretboard ins={a.ins} answer={a.midi} chosen={spot} />}
        {phase === 'wrong' && a.kind === 'valves' && <Valves show={a.combo} chosen={pressed} />}
        {phase === 'wrong' ? (fast ? null : (
          <div className="mx-auto mt-2 flex w-full max-w-md gap-2">
            {(q.sound.type !== 'none' || steps.length > 0) && <Btn aria-label="Hear it again" onClick={() => (steps.length ? playNotes(steps.map((s) => midiOf(s.p)), false, q.type !== 'tab') : playSound())}><Icon name="sound" /></Btn>}
            <Btn main autoFocus className="flex-1" onClick={advance}>Continue</Btn>
          </div>
        )) : pitched ? (
          <PitchPad clef={steps[step]?.t.staff === 'bass' ? 'bass' : q.clef ?? 'bass'} accidentals={q.accidentals} doubles={!!cfg.doubles} disabled={phase !== 'ask'} lit={lit} midi={midi} onAnswer={answerPitch} heard={heard} />
        ) : a.kind === 'fret' ? <Fretboard ins={a.ins} answer={phase === 'ask' ? null : a.midi} chosen={spot} onAnswer={pressFret} />
          : a.kind === 'valves' ? <Valves key={idx} show={phase === 'ask' ? null : a.combo} chosen={pressed} onAnswer={pressValves} /> : null}
        {a.kind === 'choice' && (phase !== 'wrong' || !!a.scores) && (
          <div className={`mx-auto mt-2 grid w-full gap-2.5 short:gap-1.5 ${a.scores ? 'option-grid max-w-3xl' : a.options.some((o) => o.length > 22) ? 'max-w-xl' : 'max-w-xl grid-cols-2 [&>:last-child:nth-child(odd)]:col-span-2'}`}>
            {a.options.map((o, i) => {
              const st = phase === 'ask' ? '' : i === a.correct ? 'border-ok! bg-ok-soft!' : i === chosen ? 'border-bad! bg-bad-soft!' : 'opacity-50';
              return <button key={o} type="button" disabled={phase !== 'ask'} onClick={() => choose(i)} aria-label={a.scores ? `Line ${o}` : undefined} className={`key min-h-14 px-4 py-2 text-lg font-semibold short:min-h-11 short:text-base ${st} ${a.scores ? 'option-score flex items-center gap-2 px-2! py-1!' : ''}`}>{a.scores ? <><span className="font-display text-xl">{o}</span><ScoreView score={a.scores[i]} maxScale={1.05} minScale={0.5} /></> : o}</button>;
            })}
          </div>
        )}
        {a.kind === 'circle' && <div className="pt-1"><Circle minor={a.minor} correct={phase === 'ask' ? null : a.pos} chosen={chosen} onAnswer={choose} /></div>}
      </div>
    </div>
  );
}

const SPRINT = 60;
function TimeBar({ onEnd }: { onEnd: () => void }) {
  const [left, setLeft] = useState(SPRINT), end = useRef(onEnd); end.current = onEnd;
  useEffect(() => {
    const stop = performance.now() + SPRINT * 1000;
    const t = setInterval(() => { const l = Math.max(0, Math.ceil((stop - performance.now()) / 1000)); setLeft(l); if (!l) { clearInterval(t); end.current(); } }, 200);
    return () => clearInterval(t);
  }, []);
  return <div className="flex flex-1 items-center gap-3" role="timer" aria-label={`${left} seconds left`}><div className="h-2.5 flex-1 overflow-hidden rounded-full bg-line"><div className={`timebar h-full rounded-full ${left <= 10 ? 'bg-bad' : 'bg-accent'}`} style={{ animationDuration: `${SPRINT}s` }} /></div><b className={`w-8 tabular-nums ${left <= 10 ? 'text-bad' : ''}`}>{left}</b></div>;
}

function praise(t: Tally[], q: Question) {
  const last = t[t.length - 1];
  const what = q.answer.kind === 'seq' && q.answer.steps.length === 1 ? nameOf(q.answer.steps[0].p) : q.answer.kind === 'choice' ? q.answer.options[q.answer.correct] : 'Correct';
  return last && last.ms < 2500 ? `${what}, in ${(last.ms / 1000).toFixed(1)} s` : what === 'Correct' ? 'Correct' : `Yes, ${what}`;
}

function Summary({ title, tally, perfect, length, exit, again, finishExtra, mode, score, bestKey }: { title: string; tally: Tally[]; perfect: number; length: number; exit: string; again: (f?: string[]) => void; finishExtra?: (r: number, t: number) => React.ReactNode; mode: Mode; score: number; bestKey: string }) {
  const right = tally.filter((t) => t.ok), acc = Math.round((100 * right.length) / Math.max(1, tally.length));
  const avg = right.length ? right.reduce((s, t) => s + t.ms, 0) / right.length : 0;
  const misses = [...new Set(tally.filter((t) => !t.ok).map((t) => t.skill))];
  const game = mode !== 'lesson', [was] = useState(() => (game ? getState().best[bestKey] ?? 0 : 0)), record = game && score > was;
  useEffect(() => { if (game) saveBest(bestKey, score); }, [game, bestKey, score]);
  const head = game ? (record ? (was ? 'New personal best' : 'First score on the board') : 'Good run') : perfect === length ? 'Not a single slip' : acc >= 80 ? 'Solid reading' : acc >= 50 ? 'Getting there' : 'Now you know what to work on';
  return (
    <div className="rise mx-auto flex min-h-dvh max-w-2xl flex-col justify-center py-8">
      {((record && was > 0) || acc >= 80) && tally.length > 3 && <Confetti />}
      <div className="mb-6 flex flex-col items-center gap-5 text-center sm:flex-row sm:text-left">
        <Ring value={acc / 100}><b className="block text-3xl"><CountUp to={game ? score : acc} suffix={game ? '' : '%'} /></b><span className="text-sm text-mute">{game ? 'right' : 'accuracy'}</span></Ring>
        <div><p className="font-semibold text-mute">{title}{mode === 'sprint' ? ', 60-second sprint' : mode === 'lives' ? ', three lives' : ''}</p><h1 className="text-3xl md:text-4xl">{head}</h1>
          <p className="mt-2 text-lg">{game ? <>{acc}% accuracy. Best: <b>{Math.max(was, score)}</b>.</> : <>{perfect} of {length} on the first try.</>}{avg > 0 && <> {(avg / 1000).toFixed(1)} s per answer.</>}</p></div>
      </div>
      {misses.length > 0 && <div className="mb-6"><h2 className="text-xl">Worth another look</h2><p className="mb-3 text-mute">These will come up more often until they stick.</p>
        <ul className="flex flex-wrap gap-2">{misses.slice(0, 8).map((m) => <li key={m} className="rounded-lg bg-bad-soft px-3 py-1.5 font-semibold">{skillLabel(m)}</li>)}</ul></div>}
      {finishExtra?.(perfect, length)}
      <div className="flex flex-wrap justify-center gap-2.5 sm:justify-start">
        {misses.length > 0 && !game && <Btn main onClick={() => again(misses)}>Drill my misses</Btn>}
        <Btn main={!misses.length || game} onClick={() => again()}>Go again</Btn>
        <LinkBtn href={exit}>Done</LinkBtn>
      </div>
    </div>
  );
}
