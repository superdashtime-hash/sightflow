import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import {
  Accidental, Articulation, Barline, Beam, Curve, Dot, Formatter, GhostNote, Glyph, GraceNote, GraceNoteGroup, Ornament, PedalMarking, Renderer, Stave, StaveConnector, StaveHairpin, StaveNote, StaveTie,
  Stem, Stroke, TabNote, TabStave, TextBracket, Tremolo, Tuplet, Voice, Volta, type RenderContext, type StemmableNote,
} from 'vexflow/bravura';
import { ACC_VEX, LETTERS, dia, keyAcc, keyVex, samePitch, type Clef, type Pitch } from '../music/theory';
import type { SMeasure, SNote, Score } from '../music/score';

export interface ScoreLayout {
  svg: SVGSVGElement;
  /** x is in viewBox units; els are the drawn notes, so callers can animate them without redrawing. */
  notes: { m: number; n: number; x: number; row: number; els: Element[] }[];
  scale: number;
  left: number;
  rows: { top: number; bottom: number; end: number }[];
}
const INK = 'currentColor', STAFF = 'var(--staff)';
const WIDTH: Record<SNote['dur'], number> = { w: 78, h: 60, q: 46, '8': 35, '16': 27 };
const vexKey = (p: Pitch) => `${LETTERS[p.l].toLowerCase()}/${p.o}`;
const DYN: Record<string, string> = { p: 'dynamicPiano', m: 'dynamicMezzo', f: 'dynamicForte', s: 'dynamicSforzando', z: 'dynamicZ' };

const measureWidth = (m: SMeasure) => Math.max(m.label || m.text || m.volta ? 110 : 60, m.notes.reduce((s, n) => s + WIDTH[n.dur] + (n.dots ? 8 : 0) + (n.keys?.some((k) => k.a) ? 10 : 0) + ((n.keys?.length ?? 1) > 1 ? 8 : 0), 18));

function draw(host: HTMLDivElement, score: Score, avail: number, maxScale: number, minScale: number, strip: boolean): ScoreLayout {
  host.innerHTML = '';
  const isTab = score.clef === 'guitar' || score.clef === 'bass4' || score.clef === 'tab5', isRhythm = score.clef === 'rhythm', grand = score.clef === 'grand';
  const ctx = new Renderer(host, Renderer.Backends.SVG).resize(strip ? 9000 : 2000, 2000).getContext();
  const svg = host.querySelector('svg') as SVGSVGElement;
  ctx.setFillStyle(INK); ctx.setStrokeStyle(INK); ctx.setBackgroundFillStyle('var(--card)');

  const head = (score.key ? Math.abs(score.key) * 11 + 10 : 0) + (score.time ? 28 : 0) + 44;
  const widths = score.measures.map(measureWidth), limit = strip ? Infinity : avail / minScale - 24;
  const rows: number[][] = [[]];
  let used = head;
  widths.forEach((w, i) => {
    if (rows[rows.length - 1].length && used + w > limit) { rows.push([]); used = 48; }
    rows[rows.length - 1].push(i); used += w;
  });

  const layout: ScoreLayout = { svg, notes: [], rows: [], scale: 1, left: 0 };
  const rowGap = grand ? 230 : isRhythm ? 95 : score.measures.some((m) => m.volta || m.sign || m.label) ? 150 : 125;
  let x0 = Infinity, x1 = 0;
  rows.forEach((ms, row) => {
    const y = 60 + row * rowGap;
    let x = 30;
    ms.forEach((mi, col) => {
      const m = score.measures[mi], isFirst = mi === 0;
      const make = (clef: Clef | 'percussion' | 'tab' | null, yy: number) => {
        const opts = { fill_style: STAFF, space_above_staff_ln: 2 };
        const st = isTab ? new TabStave(x, yy, 10, { ...opts, num_lines: score.clef === 'guitar' ? 6 : score.clef === 'tab5' ? 5 : 4 } as object) : new Stave(x, yy, 10, opts);
        st.setStyle({ fillStyle: INK, strokeStyle: STAFF });
        if (isRhythm) st.setConfigForLines([0, 1, 2, 3, 4].map((i) => ({ visible: i === 2 })));
        if (col === 0 && clef && !isRhythm) st.addClef(clef, isTab && score.clef !== 'guitar' ? 'small' : undefined);
        if (col === 0 && score.key && !isTab) st.addKeySignature(keyVex(score.key));
        if (isFirst && score.time) st.addTimeSignature(score.time);
        if (m.begRepeat) st.setBegBarType(Barline.type.REPEAT_BEGIN);
        else if (isRhythm && col === 0) st.setBegBarType(Barline.type.NONE);
        if (m.endRepeat) st.setEndBarType(Barline.type.REPEAT_END);
        else if (m.final) st.setEndBarType(Barline.type.END);
        if (m.volta) st.setVoltaType(Volta.type.BEGIN_END, m.volta, 14);
        const w = st.getNoteStartX() - x + widths[mi] + (m.endRepeat ? 14 : 0);
        st.setWidth(w);
        return st;
      };
      const top = make(grand ? 'treble' : isTab ? 'tab' : (score.clef as Clef), y);
      const bot = grand ? make('bass', y + 92) : null;
      if (bot) { const s = Math.max(top.getNoteStartX(), bot.getNoteStartX()); top.setNoteStartX(s); bot.setNoteStartX(s); }
      top.setContext(ctx).draw(); bot?.setContext(ctx).draw();
      // VexFlow centers the TAB clef for six strings; lift it for four.
      if (isTab && score.clef !== 'guitar') [...svg.querySelectorAll('.vf-clef')].at(-1)?.setAttribute('transform', `translate(0 ${score.clef === 'tab5' ? -6 : -13})`);
      if (bot) {
        const link = (t: Parameters<StaveConnector['setType']>[0]) => new StaveConnector(top, bot).setType(t).setContext(ctx).draw();
        if (col === 0) { link(StaveConnector.type.BRACE); link(StaveConnector.type.SINGLE_LEFT); }
        link(StaveConnector.type.SINGLE_RIGHT);
      }

      const state = new Map<number, number>();
      const build = (n: SNote, keys: Pitch[] | undefined, clef: Clef, color?: string): StemmableNote => {
        const style = { fillStyle: color ?? INK, strokeStyle: color ?? INK };
        const dur = n.dur + (n.dots ? 'd' : '');
        let note: StemmableNote;
        if (n.tab) {
          note = new TabNote({ positions: n.tab.map((t) => ({ str: t.s, fret: t.f })), duration: dur, stem_direction: Stem.DOWN }, true);
          if (n.dots) Dot.buildAndAttach([note], { all: true });
        } else if (!keys?.length && !n.drum && !n.rest && !isRhythm) return new GhostNote({ duration: dur });
        else {
          const rest = n.rest;
          const sn = new StaveNote({
            keys: rest ? [n.dur === 'w' && !isRhythm ? 'd/5' : 'b/4'] : n.drum ?? (isRhythm ? ['b/4'] : keys!.map(vexKey)),
            duration: dur + (rest ? 'r' : ''), clef: rest || n.drum || isRhythm ? 'treble' : clef,
            ...(n.drum || isRhythm ? { stem_direction: Stem.UP } : { auto_stem: true }),
          });
          if (!rest && keys && !isRhythm) keys.forEach((p, i) => {
            const cur = state.get(dia(p)) ?? keyAcc(score.key ?? 0, p.l);
            if (cur !== p.a) sn.addModifier(new Accidental(ACC_VEX[p.a]), i);
            state.set(dia(p), p.a);
          });
          if (n.dots) Dot.buildAndAttach([sn], { all: true });
          if (n.orn) sn.addModifier(new Ornament(n.orn), 0);
          if (n.trem) sn.addModifier(new Tremolo(n.trem), 0);
          if (n.arp) sn.addStroke(0, new Stroke(Stroke.Type.ARPEGGIO_DIRECTIONLESS));
          if (n.grace) sn.addModifier(new GraceNoteGroup([new GraceNote({ keys: [vexKey(n.grace)], duration: '8', slash: n.graceSlash, clef })], true), 0);
          if (n.artic) sn.addModifier(new Articulation(n.artic).setPosition(n.artic === 'a@a' || n.artic === 'a^' ? 3 : sn.getStemDirection() === Stem.UP ? 4 : 3), 0);
          sn.setLedgerLineStyle({ strokeStyle: color ?? INK, lineWidth: 1.4 });
          note = sn;
        }
        note.setStyle(style);
        if (note instanceof StaveNote) note.setStemStyle(style).setFlagStyle(style);
        return note;
      };
      const upper = m.notes.map((n) => build(n, n.keys, grand ? 'treble' : (score.clef as Clef), n.color));
      state.clear();
      const lower = bot ? m.notes.map((n) => build(n, n.bass, 'bass', n.bassColor)) : [];
      // Beams and tuplets must exist before formatting so tick counts and flags are right.
      const beams: Beam[] = [], tuplets: Tuplet[] = [];
      const groups = new Map<number, number[]>();
      m.notes.forEach((n, i) => { if (n.beam !== undefined) groups.set(n.beam, [...(groups.get(n.beam) ?? []), i]); });
      groups.forEach((idx) => {
        const trip = idx.filter((i) => m.notes[i].trip);
        if (trip.length) tuplets.push(new Tuplet(trip.map((i) => upper[i]), { num_notes: 3, notes_occupied: 2, bracketed: m.notes[trip[0]].dur === 'q' }));
        let run: number[] = [];
        const flush = () => { if (run.length > 1) beams.push(new Beam(run.map((i) => upper[i]))); run = []; };
        idx.forEach((i) => { const n = m.notes[i]; if ((n.dur === '8' || n.dur === '16') && !n.rest) run.push(i); else flush(); });
        flush();
      });
      beams.forEach((b) => b.setStyle({ fillStyle: INK, strokeStyle: INK }));
      if (upper.length) {
        const v1 = new Voice({ num_beats: 4, beat_value: 4 }).setMode(Voice.Mode.SOFT).addTickables(upper);
        const voices = [v1], f = new Formatter().joinVoices([v1]);
        if (bot) { const v2 = new Voice({ num_beats: 4, beat_value: 4 }).setMode(Voice.Mode.SOFT).addTickables(lower); voices.push(v2); f.joinVoices([v2]); }
        const room = top.getNoteEndX() - top.getNoteStartX() - 12;
        f.format(voices, room);
        v1.draw(ctx, top); if (bot) voices[1].draw(ctx, bot);
        beams.forEach((b) => b.setContext(ctx).draw());
        tuplets.forEach((t) => t.setContext(ctx).draw());
      }
      // Centre a lone note in its measure.
      const under = (bot ?? top).getBottomLineBottomY();
      m.notes.forEach((n, i) => {
        const nx = upper[i].getAbsoluteX();
        layout.notes.push({ m: mi, n: i, x: nx + 6, row, els: [upper[i], lower[i]].flatMap((v) => { const e = v && document.getElementById(`vf-${v.getAttribute('id')}`); return e ? [e] : []; }) });
        if (n.chord) text(ctx, n.chord, nx - 2, Math.min(top.getTopLineTopY() - 14, ...upper[i].getYs().map((v) => v - 14), upper[i].hasStem() ? upper[i].getStemExtents().topY - 8 : Infinity), 17, 'chord-text');
        if (n.lab) text(ctx, n.lab, nx + 6, under + 38, 13, 'day-text', 'middle');
        if (n.dyn) { let gx = nx - 2; for (const ch of n.dyn) gx += Glyph.renderGlyph(ctx, gx, under + 34, 34, DYN[ch]).x_max ? (ch === 'm' ? 18 : ch === 's' ? 9 : 13) : 12; }
        if (n.slurNext && i + 1 < m.notes.length) {
          const tie = n.keys?.[0] && m.notes[i + 1].keys?.[0] && samePitch(n.keys[0], m.notes[i + 1].keys![0]);
          if (tie) new StaveTie({ first_note: upper[i], last_note: upper[i + 1], first_indices: [0], last_indices: [0] }).setContext(ctx).draw();
          else new Curve(upper[i], upper[m.notes.length - 1], { cps: [{ x: 0, y: 22 }, { x: 0, y: 22 }], y_shift: 16 } as object).setContext(ctx).draw();
        }
      });
      if (m.hairpin && upper.length) new StaveHairpin({ first_note: upper[0], last_note: upper[upper.length - 1] }, m.hairpin === 'cresc' ? StaveHairpin.type.CRESC : StaveHairpin.type.DECRESC)
        .setContext(ctx).setRenderOptions({ height: 12, y_shift: 6, left_shift_px: 0, right_shift_px: 6, left_shift_ticks: 0, right_shift_ticks: 0 }).setPosition(4).draw();
      if (m.ottava && upper.length) new TextBracket({ start: upper[0] as StaveNote, stop: upper[upper.length - 1] as StaveNote, text: '8', superscript: 'va', position: 'top' }).setLine(1).setContext(ctx).draw();
      if (m.pedal && upper.length) { const pm = PedalMarking.createSustain([upper[0], upper[upper.length - 1]] as StaveNote[]); pm.setStyle({ fillStyle: INK, strokeStyle: INK }); pm.setLine(1).setContext(ctx).draw(); }
      const lx = top.getX(), rx = lx + top.getWidth(), ty = top.getTopLineTopY();
      if (m.sign) Glyph.renderGlyph(ctx, top.getNoteStartX() + 2, ty - 16, 34, m.sign);
      if (m.text) text(ctx, m.text, rx - 4, ty - 12, 14, 'road-text', 'end');
      if (m.label) text(ctx, m.label, (top.getNoteStartX() + rx) / 2, under + 26, 17, 'label-text', 'middle');
      if (col === 0) layout.rows.push({ top: ty, bottom: under, end: rx });
      layout.rows[row].end = rx;
      x0 = Math.min(x0, lx); x1 = Math.max(x1, rx);
      x = rx;
    });
  });

  // Crop to content, but never tighter than a nominal staff so the size stays steady between questions.
  const bb = svg.getBBox(), last = layout.rows[layout.rows.length - 1], pad = 6;
  const slack = isRhythm ? -4 : 30;
  const left = Math.min(x0, bb.x) - pad, right = Math.max(x1, bb.x + bb.width) + pad;
  const topY = Math.min(layout.rows[0].top - slack, bb.y) - pad, bottomY = Math.max(last.bottom + slack, bb.y + bb.height) + pad;
  const w = right - left, h = bottomY - topY, scale = strip ? maxScale : Math.min(maxScale, avail / w);
  layout.scale = scale; layout.left = left;
  svg.setAttribute('viewBox', `${left} ${topY} ${w} ${h}`);
  svg.removeAttribute('style');
  svg.setAttribute('width', String(Math.floor(w * scale)));
  svg.setAttribute('height', String(Math.floor(h * scale)));
  return layout;
}
function text(ctx: RenderContext, s: string, x: number, y: number, size: number, cls: string, anchor = 'start') {
  const g = ctx.openGroup() as SVGGElement;
  const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
  t.setAttribute('x', String(x)); t.setAttribute('y', String(y)); t.setAttribute('font-size', String(size));
  t.setAttribute('text-anchor', anchor); t.setAttribute('class', cls); t.setAttribute('fill', INK); t.setAttribute('stroke', 'none');
  t.textContent = s; g.appendChild(t);
  ctx.closeGroup();
}

export default function ScoreView({ score, maxScale = 1.9, minScale = 1.05, strip = false, layoutRef, onDraw, className = '' }: {
  score: Score; maxScale?: number; minScale?: number; strip?: boolean; layoutRef?: RefObject<ScoreLayout | null>; onDraw?: () => void; className?: string;
}) {
  const box = useRef<HTMLDivElement>(null), host = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(0);
  useLayoutEffect(() => { if (!strip) setW(box.current!.clientWidth); }, [strip]);
  useEffect(() => {
    const ro = new ResizeObserver(() => { if (!strip) setW(box.current?.clientWidth ?? 0); });
    ro.observe(box.current!);
    return () => ro.disconnect();
  }, [strip]);
  useLayoutEffect(() => {
    if ((!w && !strip) || !host.current) return;
    // Root font size grows on very large displays; notation grows with it.
    const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;
    const l = draw(host.current, score, w || 1, maxScale * rem, minScale, strip);
    if (layoutRef) layoutRef.current = l;
    onDraw?.();
    // onDraw is a notification, not an input.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [score, w, maxScale, minScale, strip, layoutRef]);
  return (
    <div ref={box} className={`score w-full ${className}`} role="img" aria-label={score.description ?? 'Music notation'}>
      <div ref={host} className={strip ? '' : 'flex justify-center'} aria-hidden="true" />
    </div>
  );
}

/** Light up drawn notes in time with playback. `at` holds one start time in seconds per note. */
export function sing(layout: ScoreLayout | null, at: number[], hold = 0.3) {
  layout?.notes.forEach((n, i) => { if (at[i] === undefined) return; setTimeout(() => n.els.forEach((e) => e.classList.add('sing')), at[i] * 1000); setTimeout(() => n.els.forEach((e) => e.classList.remove('sing')), (at[i] + hold) * 1000); });
}
