/** YIN pitch detection. Returns null for silence or unpitched sound. */
export function detectPitch(buf: Float32Array, rate: number, minHz = 38, maxHz = 1600): { hz: number; clarity: number } | null {
  let energy = 0;
  for (let i = 0; i < buf.length; i++) energy += buf[i] * buf[i];
  if (Math.sqrt(energy / buf.length) < 0.008) return null;
  const W = Math.floor(buf.length / 2), maxT = Math.min(W - 1, Math.floor(rate / minHz)), minT = Math.max(2, Math.floor(rate / maxHz));
  const d = new Float32Array(maxT + 1);
  let run = 0;
  d[0] = 1;
  for (let t = 1; t <= maxT; t++) {
    let s = 0;
    for (let i = 0; i < W; i++) { const x = buf[i] - buf[i + t]; s += x * x; }
    run += s;
    d[t] = run ? (s * t) / run : 1;
  }
  let tau = -1;
  for (let t = minT; t < maxT; t++) if (d[t] < 0.14) { while (t + 1 < maxT && d[t + 1] < d[t]) t++; tau = t; break; }
  if (tau < 0) return null;
  const a = d[tau - 1], b = d[tau], c = d[tau + 1], den = a + c - 2 * b;
  const refined = tau + (den ? (a - c) / (2 * den) : 0);
  return { hz: rate / refined, clarity: 1 - b };
}
export const hzToMidi = (hz: number) => 69 + 12 * Math.log2(hz / 440);

/** Turns a stream of frame pitches into single note-on events. */
export class NoteGate {
  private cand = -1; private count = 0; private held = -1; private quiet = 0;
  constructor(private need = 4) {}
  push(m: number | null): number | null {
    if (m === null) { this.cand = -1; this.count = 0; if (++this.quiet > 4) this.held = -1; return null; }
    this.quiet = 0;
    const r = Math.round(m);
    if (Math.abs(m - r) > 0.42) return null; // between two notes: wait for it to settle
    if (r === this.cand) this.count++; else { this.cand = r; this.count = 1; }
    if (this.count >= this.need && r !== this.held) { this.held = r; return r; }
    return null;
  }
  reset() { this.cand = this.held = -1; this.count = this.quiet = 0; }
}
