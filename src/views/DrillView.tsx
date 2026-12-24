import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { drum, playNotes } from '../audio/synth';
import { useMidi } from '../audio/midi';
import { Circle, MicPad, MidiPad, NamePad, Piano, PlaceStaff } from '../components/AnswerPads';
import ScoreView from '../components/ScoreView';
import { Bar, Btn, Icon, LinkBtn, Segmented } from '../components/ui';
import { makeQuestion, matches, skillLabel, type DrillCfg, type Question } from '../music/questions';
import { paint, type Target } from '../music/score';
import { dia, fromDia, midi as midiOf, mod, nameOct, nameOf } from '../music/theory';
import { addXp, getState, record, updateSettings, useStore, type InputMode } from '../store';

type Got = { midi: number } | { l: number; a: number };
interface Mark { t: Target; color: string }
interface Tally { ok: boolean; ms: number; skill: string }

export default function DrillView({ title, cfg, length, exit, onFinish, finishExtra }: {
  title: string; cfg: DrillCfg; length: number; exit: string;
  onFinish?: (right: number, total: number) => void;
  finishExtra?: (right: number, total: number) => React.ReactNode;
}) {
  const [round, setRound] = useState(0);
  const [focus, setFocus] = useState<string[] | undefined>(cfg.focus);
  const live = useMemo(() => ({ ...cfg, focus }), [cfg, focus]);
  return <Session key={round} {...{ title, cfg: live, length, exit, onFinish, finishExtra }} again={(f) => { setFocus(f); setRound(round + 1); }} />;
}

function Session({ title, cfg, length, exit, onFinish, finishExtra, again }: Parameters<typeof DrillView>[0] & { again: (focus?: string[]) => void }) {
  const recent = useRef<string[]>([]), retry = useRef<{ q: Question; at: number }[]>([]);
  const next = useCallback((i: number): Question => {
    // A missed question comes back a few cards later, while it is still fresh.
    const r = retry.current.findIndex((x) => x.at <= i);
    if (r >= 0) return retry.current.splice(r, 1)[0].q;
    const q = makeQuestion(cfg, { items: getState().items, recent: recent.current });
    recent.current.push(q.skill);
    return q;
  }, [cfg]);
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
  const start = useRef(performance.now()), missed = useRef(false), timer = useRef(0);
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
    if (!ok) { missed.current = true; setShakeKey((k) => k + 1); }
    start.current = performance.now();
  };
  const playSound = (x: Question = q) => { if (x.sound.type === 'notes') playNotes(x.sound.midis, x.sound.chord, x.type !== 'tab'); else if (x.sound.type === 'drum') drum(x.sound.id); };
  const advance = () => {
    clearTimeout(timer.current);
    const n = idx + 1;
    if (n >= length) {
      setDone(true); addXp(20);
      onFinish?.(perfect, length);
      return;
    }
    missed.current = false;
    setIdx(n); setQ(next(n)); setStep(0); setMarks([]); setPhase('ask'); setNote(''); setChosen(null); setHits([]);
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
    if (phase !== 'right') return;
    timer.current = window.setTimeout(advance, q.sound.type === 'notes' && q.sound.midis.length > 1 ? 1100 : 750);
    return () => clearTimeout(timer.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if (phase === 'wrong' && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); advance(); } };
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

  if (done) return <Summary {...{ title, tally, perfect, length, exit, again, finishExtra }} />;

  const steps = q.answer.kind === 'seq' ? q.answer.steps : [];
  const lit: Record<number, string> = {};
  if (phase !== 'ask' && steps.length === 1) { lit[mod(midiOf(steps[0].p), 12)] = 'var(--ok)'; if (strict) { delete lit[mod(midiOf(steps[0].p), 12)]; lit[midiOf(steps[0].p)] = 'var(--ok)'; } }
  if (q.answer.kind === 'set') hits.forEach((i) => { const p = (q.answer as { pitches: { l: number; a: number; o: number }[] }).pitches[i]; lit[mod(midiOf(p), 12)] = phase === 'wrong' ? 'var(--bad)' : 'var(--ok)'; });

  return (
    <div className="mx-auto flex min-h-dvh max-w-3xl flex-col safe-top">
      <header className="flex items-center gap-3 py-3">
        <a href={exit} aria-label="Leave drill" className="-ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute"><Icon name="close" /></a>
        <Bar value={(idx + (phase === 'ask' ? 0 : 1)) / length} label={`${title} progress`} />
        <span className={`min-w-14 text-right text-sm font-bold tabular-nums ${combo >= 3 ? 'text-ink' : 'text-mute'}`}>{combo >= 3 ? <span className="rounded-md bg-mark px-1.5 py-0.5 text-[#161a26]">{combo} in a row</span> : `${idx + 1} of ${length}`}</span>
      </header>

      <h1 className="mt-2 mb-3 text-center text-xl md:text-2xl [@media(max-height:700px)]:mt-0">{q.prompt}</h1>
      <div key={`${idx}-${shakeKey}`} className={`drill-card ${q.answer.kind === 'circle' ? 'compact' : ''} card flex max-h-104 min-h-52 flex-1 flex-col [@media(max-height:700px)]:min-h-36 [@media(max-height:700px)]:py-1 items-center justify-center gap-4 px-2 py-4 md:min-h-60 md:flex-none ${phase === 'right' ? 'fx-ok' : shakeKey && note ? 'fx-bad' : ''}`}>
        {q.big && <div className="px-4 text-center font-display text-5xl font-bold md:text-6xl">{q.big}</div>}
        {shown && <ScoreView score={shown} maxScale={2.2} />}
        {q.answer.kind === 'place' && <PlaceStaff key={idx} clef={q.answer.clef} answer={chosen === null ? null : { want: dia(q.answer.p), got: chosen }} onAnswer={choose} />}
      </div>

      {steps.length > 1 && (
        <ol className="mt-3 flex justify-center gap-2" aria-label="Your answers">
          {steps.map((s, i) => {
            const m = marks[i];
            return <li key={i} className={`grid h-11 min-w-11 place-items-center rounded-xl border px-2 text-lg font-bold ${m ? (m.color.includes('ok') ? 'border-ok bg-ok-soft text-ok' : 'border-bad bg-bad-soft text-bad') : i === step && phase === 'ask' ? 'border-accent' : 'border-line text-mute'}`}>{m ? nameOf(s.p) : <span className="sr-only">unanswered</span>}</li>;
          })}
        </ol>
      )}
      {q.answer.kind === 'set' && (
        <p className="mt-3 text-center text-lg font-bold" aria-live="polite">{q.answer.pitches.map((p, i) => (hits.includes(i) ? nameOf(p) : '•')).join('  ')}</p>
      )}

      <div className="feedback my-2 min-h-14 text-center" aria-live="assertive">
        {phase === 'right' && <p className="rise pt-2 text-lg font-bold text-ok">{praise(tally, q)}</p>}
        {note && phase !== 'right' && <p className="rise mx-auto max-w-prose rounded-xl bg-bad-soft px-4 py-2.5 text-left text-ink sm:text-center">{note}</p>}
      </div>

      <div className="mt-auto md:mt-0 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        {phase === 'wrong' ? (
          <div className="mx-auto flex max-w-md gap-2">
            {(q.sound.type !== 'none' || steps.length > 0) && <Btn aria-label="Hear it again" onClick={() => (steps.length ? playNotes(steps.map((s) => midiOf(s.p)), false, q.type !== 'tab') : playSound())}><Icon name="sound" /></Btn>}
            <Btn main autoFocus className="flex-1" onClick={advance}>Continue</Btn>
          </div>
        ) : pitched ? (
          <div className="grid gap-3">
            <div className="mx-auto w-full max-w-md">
              <Segmented<InputMode> label="Answer with" value={input} onChange={(v) => updateSettings({ input: v })} options={[{ v: 'names', t: 'Names' }, { v: 'piano', t: 'Piano' }, { v: 'mic', t: 'Mic' }, { v: 'midi', t: 'MIDI' }]} />
            </div>
            {input === 'names' && <NamePad accidentals={q.accidentals} doubles={!!cfg.doubles} disabled={phase !== 'ask'} onAnswer={answerPitch} />}
            {input === 'piano' && <Piano clef={steps[step]?.t.staff === 'bass' ? 'bass' : q.clef ?? 'bass'} disabled={phase !== 'ask'} onAnswer={(m) => answerPitch({ midi: m })} lit={lit} />}
            {input === 'mic' && <MicPad onAnswer={heard} />}
            {input === 'midi' && <MidiPad midi={midi} />}
          </div>
        ) : q.answer.kind === 'choice' ? (
          <div className={`mx-auto grid max-w-xl gap-2.5 ${q.answer.options.some((o) => o.length > 22) ? '' : 'grid-cols-2'}`}>
            {q.answer.options.map((o, i) => {
              const st = phase === 'ask' ? '' : i === (q.answer as { correct: number }).correct ? 'border-ok! bg-ok-soft!' : i === chosen ? 'border-bad! bg-bad-soft!' : 'opacity-50';
              return <button key={o} type="button" disabled={phase !== 'ask'} onClick={() => choose(i)} className={`key min-h-14 px-4 py-2 text-lg font-semibold ${st}`}>{o}</button>;
            })}
          </div>
        ) : null}
        {q.answer.kind === 'circle' && <div className="pt-3"><Circle minor={q.answer.minor} correct={phase === 'ask' ? null : q.answer.pos} chosen={chosen} onAnswer={choose} /></div>}
      </div>
    </div>
  );
}

function praise(t: Tally[], q: Question) {
  const last = t[t.length - 1];
  const what = q.answer.kind === 'seq' && q.answer.steps.length === 1 ? nameOf(q.answer.steps[0].p) : q.answer.kind === 'choice' ? q.answer.options[q.answer.correct] : 'Correct';
  return last && last.ms < 2500 ? `${what}, in ${(last.ms / 1000).toFixed(1)} s` : what === 'Correct' ? 'Correct' : `Yes, ${what}`;
}

function Summary({ title, tally, perfect, length, exit, again, finishExtra }: { title: string; tally: Tally[]; perfect: number; length: number; exit: string; again: (f?: string[]) => void; finishExtra?: (r: number, t: number) => React.ReactNode }) {
  const right = tally.filter((t) => t.ok), acc = Math.round((100 * right.length) / Math.max(1, tally.length));
  const avg = right.length ? right.reduce((s, t) => s + t.ms, 0) / right.length : 0;
  const misses = [...new Set(tally.filter((t) => !t.ok).map((t) => t.skill))];
  return (
    <div className="rise mx-auto flex min-h-dvh max-w-xl flex-col justify-center py-8">
      <p className="font-semibold text-mute">{title}</p>
      <h1 className="text-4xl">{perfect === length ? 'Not a single slip' : acc >= 80 ? 'Solid reading' : acc >= 50 ? 'Getting there' : 'Good, now you know what to work on'}</h1>
      <dl className="my-6 grid grid-cols-3 gap-3">
        {[['Accuracy', `${acc}%`], ['Avg. time', avg ? `${Math.round(avg)} ms` : '–'], ['First try', `${perfect}/${length}`]].map(([k, v]) => (
          <div key={k} className="card p-4"><dt className="text-sm text-mute">{k}</dt><dd className="mt-1 text-xl font-bold whitespace-nowrap sm:text-2xl">{v}</dd></div>
        ))}
      </dl>
      {misses.length > 0 && <div className="mb-6"><h2 className="text-xl">Worth another look</h2><p className="mb-3 text-mute">These will come up more often until they stick.</p>
        <ul className="flex flex-wrap gap-2">{misses.slice(0, 8).map((m) => <li key={m} className="rounded-lg bg-bad-soft px-3 py-1.5 font-semibold">{skillLabel(m)}</li>)}</ul></div>}
      {finishExtra?.(perfect, length)}
      <div className="flex flex-wrap gap-2.5">
        {misses.length > 0 && <Btn main onClick={() => again(misses)}>Drill my misses</Btn>}
        <Btn main={!misses.length} onClick={() => again()}>Go again</Btn>
        <LinkBtn href={exit}>Done</LinkBtn>
      </div>
    </div>
  );
}
