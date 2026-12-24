import { audio, ringingUntil } from './synth';
import { NoteGate, detectPitch, hzToMidi } from './pitch';

export interface MicFrame { midi: number | null; level: number }
/** Opens the microphone; returns a stop function. Audio is analyzed on the device and never stored or sent. */
export async function startMic(onNote: (midi: number) => void, onFrame: (f: MicFrame) => void): Promise<() => void> {
  if (!navigator.mediaDevices?.getUserMedia) throw new Error('This browser cannot use the microphone here. Open SightFlow over https.');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  } catch (e) {
    const n = (e as DOMException).name;
    throw new Error(n === 'NotAllowedError' ? 'Microphone access is blocked. Allow it in your browser\'s site settings, then try again.' : n === 'NotFoundError' ? 'No microphone found. Plug one in, or answer with the piano or note names.' : 'The microphone could not start. Close other apps that may be using it, then try again.');
  }
  const ctx = audio(), src = ctx.createMediaStreamSource(stream), an = ctx.createAnalyser();
  an.fftSize = 4096; src.connect(an);
  const buf = new Float32Array(an.fftSize), gate = new NoteGate();
  const timer = window.setInterval(() => {
    an.getFloatTimeDomainData(buf);
    // Skip our own sound, but remember the held note so a sustained answer is not counted twice.
    if (performance.now() < ringingUntil) { onFrame({ midi: null, level: 0 }); return; }
    let s = 0; for (let i = 0; i < buf.length; i += 4) s += buf[i] * buf[i];
    const p = detectPitch(buf, ctx.sampleRate), m = p ? hzToMidi(p.hz) : null;
    onFrame({ midi: m, level: Math.min(1, Math.sqrt((s * 4) / buf.length) * 6) });
    const n = gate.push(m);
    if (n !== null) onNote(n);
  }, 35);
  return () => { clearInterval(timer); src.disconnect(); stream.getTracks().forEach((t) => t.stop()); };
}
