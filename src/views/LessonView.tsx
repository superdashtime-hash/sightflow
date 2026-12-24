import { useMemo, useRef, useState } from 'react';
import { audio, click, playChords, playNotes, tone } from '../audio/synth';
import { ChordBox, Fretboard, Valves } from '../components/Boards';
import ScoreView, { sing, type ScoreLayout } from '../components/ScoreView';
import { Bar, Btn, Icon, LinkBtn } from '../components/ui';
import { LESSONS, type Card, type Lesson } from '../music/lessons';
import { beatStarts, parseCell, ticksOf } from '../music/rhythm';
import { midi } from '../music/theory';
import { getState, setState } from '../store';
import { instrumentOf } from '../music/instruments';
import { personalize } from '../music/presets';
import DrillView from './DrillView';

function playCard(c: Card, l: ScoreLayout | null) {
  if (c.rhythm) {
    const a = audio(), { beats, total } = beatStarts(c.rhythm.meter), s = 60 / 84 / 48, t0 = a.currentTime + 0.1;
    beats.forEach((b, i) => click(t0 + b.t * s, i ? 'beat' : 'accent'));
    let t = 0; const at: number[] = [];
    for (const n of c.rhythm.cells.flatMap((x) => parseCell(x, 0))) { const d = ticksOf(n); at.push(0.1 + t * s); if (!n.rest && t < total) tone(67, t0 + t * s, d * s * 0.8, 0.35); t += d; }
    sing(l, at, 0.2);
  } else if (c.chords) { playChords(c.chords); sing(l, c.chords.map((_, i) => i * 0.9), 0.8); }
  else if (c.play) {
    // Cards that show one pitch and sound another already account for the instrument.
    const first = c.score?.measures[0].notes[0]?.keys?.[0], n = l?.notes.length ?? 0;
    playNotes(c.play, c.chord, !!first && midi(first) === c.play[0]);
    if (!c.chord && n === c.play.length) sing(l, c.play.map((_, i) => i * 0.28));
  }
}
export default function LessonView({ lesson }: { lesson: Lesson }) {
  const [i, setI] = useState(0), drawn = useRef<ScoreLayout | null>(null);
  const quiz = useMemo(() => personalize(lesson.quiz, instrumentOf(getState().profile.instrument)), [lesson]);
  const c = lesson.cards[i];
  if (!c) return (
    <DrillView title={lesson.title} cfg={quiz} length={5} exit="#/learn"
      onFinish={(r) => setState((s) => ({ ...s, lessons: { ...s.lessons, [lesson.id]: { best: Math.max(r, s.lessons[lesson.id]?.best ?? 0), done: (s.lessons[lesson.id]?.done ?? 0) + 1 } } }))}
      finishExtra={(r) => {
        const nx = LESSONS[LESSONS.indexOf(lesson) + 1];
        return <div className="mb-6"><p className="mb-3">{r >= 4 ? 'Lesson passed.' : 'Get 4 of 5 on the first try to pass this lesson.'}</p>
          <div className="flex flex-wrap gap-2.5">{lesson.practice && <LinkBtn href={lesson.practice.href}>{lesson.practice.label}</LinkBtn>}{r >= 4 && nx && <LinkBtn href={`#/lesson/${nx.id}`}>Next: {nx.title}</LinkBtn>}</div></div>;
      }} />
  );
  return (
    <div className="lesson mx-auto flex min-h-dvh max-w-3xl flex-col pb-[max(1.25rem,env(safe-area-inset-bottom))] safe-top">
      <header className="flex items-center gap-3 py-3">
        <a href="#/learn" aria-label="Leave lesson" className="-ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute"><Icon name="close" /></a>
        <Bar value={i / (lesson.cards.length + 1)} label="Lesson progress" />
      </header>
      <div key={i} className="lesson-body rise flex flex-1 flex-col justify-center py-4 short:py-0">
        <div className="lesson-title mb-4 short:mb-2"><p className="font-semibold text-mute">{lesson.title}</p><h1 className="text-3xl md:text-4xl short:text-2xl">{c.title}</h1></div>
        {(c.score || c.box) && <div className="lesson-pic card ink-in mb-5 grid min-h-48 place-items-center px-2 py-4 short:min-h-0 short:py-1">
          {c.score && <ScoreView score={c.score} layoutRef={drawn} maxScale={2.1} />}{c.box && <ChordBox frets={c.box} />}
          {c.valves && <div className="w-full pt-2"><Valves show={c.valves} /></div>}{c.neck && <div className="w-full pt-2"><Fretboard ins={c.neck.ins} answer={c.neck.midi} chosen={null} /></div>}
        </div>}
        <p className="lesson-words max-w-prose text-lg leading-relaxed short:text-base">{c.body}</p>
      </div>
      <div className="sticky bottom-0 flex justify-end gap-2.5 bg-bg pt-2 pb-1">
        {i > 0 && <Btn aria-label="Previous card" onClick={() => setI(i - 1)}><Icon name="back" /></Btn>}
        {(c.play || c.rhythm || c.chords) && <Btn onClick={() => playCard(c, drawn.current)} className="flex items-center gap-2"><Icon name="sound" />Hear it</Btn>}
        <Btn main className="flex-1 lg:max-w-xl" onClick={() => setI(i + 1)}>{i + 1 < lesson.cards.length ? 'Next' : 'Take the quiz'}</Btn>
      </div>
    </div>
  );
}
