import { getState } from '../store';

let ctx: AudioContext | null = null, master: GainNode | null = null, noise: AudioBuffer | null = null;
/** Must be called from a user gesture the first time. */
export function audio(): AudioContext {
  if (!ctx) {
    ctx = new AudioContext({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.connect(comp).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') void ctx.resume();
  const { sound, volume } = getState().settings;
  master!.gain.value = sound ? volume : 0;
  return ctx;
}
/** performance.now() until which our own sound may be ringing; the microphone ignores input before it. */
export let ringingUntil = 0;
const ring = (secs: number) => { if (getState().settings.sound) ringingUntil = Math.max(ringingUntil, performance.now() + secs * 1000); };

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);
export function tone(m: number, at?: number, dur = 0.7, gain = 0.32, out?: AudioNode) {
  const c = audio(), t = at ?? c.currentTime, f = hz(m);
  const env = c.createGain(), lp = c.createBiquadFilter();
  lp.type = 'lowpass'; lp.frequency.setValueAtTime(Math.min(9000, f * 7 + 900), t); lp.frequency.exponentialRampToValueAtTime(Math.min(3000, f * 2 + 300), t + dur);
  env.gain.setValueAtTime(0.0001, t);
  env.gain.exponentialRampToValueAtTime(gain, t + 0.008);
  env.gain.exponentialRampToValueAtTime(gain * 0.35, t + 0.18);
  env.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
  // A small stack of partials gives a soft electric-piano color.
  for (const [mult, g, type] of [[1, 0.7, 'triangle'], [2, 0.22, 'sine'], [3, 0.09, 'sine'], [5, 0.03, 'sine']] as const) {
    const o = c.createOscillator(), og = c.createGain();
    o.type = type; o.frequency.value = f * mult; og.gain.value = g;
    o.connect(og).connect(lp); o.start(t); o.stop(t + dur + 0.3);
  }
  lp.connect(env).connect(out ?? master!);
}
export function playNotes(midis: number[], chord = false, spelled = true) {
  const c = audio(), t = c.currentTime + 0.01, step = 0.28;
  // Written pitch to sounding pitch for transposing instruments.
  const shift = spelled ? -getState().settings.transpose : 0;
  midis.forEach((m, i) => tone(m + shift, chord ? t : t + i * step, chord ? 1.1 : 0.5, chord ? 0.2 : 0.3));
  if (chord && midis.length) ring(1.5); else ring(midis.length * step + 0.6);
}
export function playChords(chords: number[][], gap = 0.9) {
  const c = audio(), t = c.currentTime + 0.01, shift = -getState().settings.transpose;
  chords.forEach((ch, i) => ch.forEach((m) => tone(m + shift, t + i * gap, gap * 1.1, 0.16)));
  ring(chords.length * gap + 0.6);
}
export function click(at: number, level: 'accent' | 'beat' | 'sub', out?: AudioNode) {
  const c = audio(), o = c.createOscillator(), g = c.createGain();
  o.type = 'square'; o.frequency.value = level === 'accent' ? 1760 : level === 'beat' ? 1175 : 880;
  g.gain.setValueAtTime(level === 'accent' ? 0.16 : level === 'beat' ? 0.1 : 0.035, at);
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
  o.connect(g).connect(out ?? master!); o.start(at); o.stop(at + 0.06);
}
/** A gain node to schedule a take through, so it can be silenced at once. */
export function bus(): GainNode { audio(); const g = ctx!.createGain(); g.connect(master!); return g; }

export function drum(id: string, at?: number, out?: AudioNode) {
  const c = audio(), t = at ?? c.currentTime + 0.01, dest = out ?? master!;
  const hit = (freq: number, to: number, len: number, g: number) => {
    const o = c.createOscillator(), e = c.createGain();
    o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(to, t + len * 0.6);
    e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(e).connect(dest); o.start(t); o.stop(t + len + 0.02);
  };
  const hiss = (type: BiquadFilterType, f: number, len: number, g: number) => {
    const s = c.createBufferSource(), b = c.createBiquadFilter(), e = c.createGain();
    s.buffer = noise; b.type = type; b.frequency.value = f;
    e.gain.setValueAtTime(g, t); e.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(b).connect(e).connect(dest); s.start(t); s.stop(t + len + 0.02);
  };
  switch (id) {
    case 'kick': hit(150, 42, 0.35, 0.9); break;
    case 'snare': hit(210, 140, 0.14, 0.4); hiss('highpass', 1500, 0.2, 0.4); break;
    case 'hat': hiss('highpass', 8000, 0.06, 0.35); break;
    case 'pedal': hiss('highpass', 6000, 0.04, 0.25); break;
    case 'ride': hiss('bandpass', 7000, 0.6, 0.3); hit(3200, 3180, 0.4, 0.04); break;
    case 'crash': hiss('highpass', 4000, 1.3, 0.35); break;
    case 'high': hit(300, 200, 0.28, 0.6); break;
    case 'mid': hit(215, 140, 0.32, 0.6); break;
    case 'floor': hit(130, 80, 0.45, 0.7); break;
    case 'stick': hit(1700, 1100, 0.04, 0.3); break;
  }
  ring(0.8);
}
