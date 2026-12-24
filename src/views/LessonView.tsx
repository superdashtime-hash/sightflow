import { useMemo, useState } from 'react';
import { audio, click, playNotes, tone } from '../audio/synth';
import ScoreView from '../components/ScoreView';
import { Bar, Btn, Icon, LinkBtn } from '../components/ui';
import { LESSONS, type Card, type Lesson } from '../music/lessons';
import { beatStarts, parseCell, ticksOf } from '../music/rhythm';
import { setState } from '../store';
import DrillView from './DrillView';

function playCard(c: Card) {
  if (c.rhythm) {
    const a = audio(), { beats, total } = beatStarts(c.rhythm.meter), s = 60 / 84 / 48, t0 = a.currentTime + 0.1;
    beats.forEach((b, i) => click(t0 + b.t * s, i ? 'beat' : 'accent'));
    let t = 0;
    for (const n of c.rhythm.cells.flatMap((x) => parseCell(x, 0))) { const d = ticksOf(n); if (!n.rest && t < total) tone(67, t0 + t * s, d * s * 0.8, 0.35); t += d; }
  } else if (c.play) playNotes(c.play, c.chord, c.score?.clef !== 'guitar' && c.score?.clef !== 'bass4');
}
export default function LessonView({ lesson }: { lesson: Lesson }) {
  const [i, setI] = useState(0);
  const quiz = useMemo(() => ({ ...lesson.quiz }), [lesson]);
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
    <div className="mx-auto flex min-h-dvh max-w-2xl flex-col pb-[max(1.25rem,env(safe-area-inset-bottom))] safe-top">
      <header className="flex items-center gap-3 py-3">
        <a href="#/learn" aria-label="Leave lesson" className="-ml-2 grid h-11 w-11 place-items-center rounded-xl text-mute"><Icon name="close" /></a>
        <Bar value={i / (lesson.cards.length + 1)} label="Lesson progress" />
      </header>
      <div key={i} className="rise flex flex-1 flex-col justify-center py-4">
        <p className="font-semibold text-mute">{lesson.title}</p>
        <h1 className="mb-4 text-3xl md:text-4xl">{c.title}</h1>
        {c.score && <div className="card mb-5 grid min-h-48 place-items-center px-2 py-4"><ScoreView score={c.score} /></div>}
        <p className="max-w-prose text-lg leading-relaxed">{c.body}</p>
      </div>
      <div className="flex gap-2.5">
        {i > 0 && <Btn aria-label="Previous card" onClick={() => setI(i - 1)}><Icon name="back" /></Btn>}
        {(c.play || c.rhythm) && <Btn onClick={() => playCard(c)} className="flex items-center gap-2"><Icon name="sound" />Hear it</Btn>}
        <Btn main className="flex-1" onClick={() => setI(i + 1)}>{i + 1 < lesson.cards.length ? 'Next' : 'Take the quiz'}</Btn>
      </div>
    </div>
  );
}
