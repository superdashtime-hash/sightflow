import { useEffect, useRef, useState } from 'react';

export const midiSupported = () => typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
export interface MidiState { status: 'off' | 'unsupported' | 'denied' | 'ready'; devices: { id: string; name: string }[] }
let accessPromise: Promise<MIDIAccess> | null = null;

/** Listens to one MIDI input, or all of them, while `enabled`. Hot-plugging updates the device list. */
export function useMidi(enabled: boolean, deviceId: string, onNote: (midi: number) => void): MidiState {
  const [st, setSt] = useState<MidiState>({ status: 'off', devices: [] });
  const cb = useRef(onNote);
  cb.current = onNote;
  useEffect(() => {
    if (!enabled) { setSt({ status: 'off', devices: [] }); return; }
    if (!midiSupported()) { setSt({ status: 'unsupported', devices: [] }); return; }
    let acc: MIDIAccess | null = null, dead = false;
    const handler = (e: MIDIMessageEvent) => {
      const d = e.data;
      if (d && (d[0] & 0xf0) === 0x90 && d[2] > 0) cb.current(d[1]);
    };
    const wire = () => {
      if (!acc || dead) return;
      const inputs = [...acc.inputs.values()].filter((i) => i.state === 'connected');
      // A saved device that is unplugged falls back to listening to everything.
      const known = inputs.some((i) => i.id === deviceId);
      acc.inputs.forEach((i) => i.removeEventListener('midimessage', handler as EventListener));
      inputs.forEach((i) => { if (!known || i.id === deviceId) { i.addEventListener('midimessage', handler as EventListener); void i.open(); } });
      setSt({ status: 'ready', devices: inputs.map((i) => ({ id: i.id, name: i.name || 'MIDI device' })) });
    };
    (accessPromise ??= navigator.requestMIDIAccess()).then((a) => {
      if (dead) return;
      acc = a; a.addEventListener('statechange', wire); wire();
    }, () => { accessPromise = null; if (!dead) setSt({ status: 'denied', devices: [] }); });
    return () => {
      dead = true;
      acc?.removeEventListener('statechange', wire);
      acc?.inputs.forEach((i) => i.removeEventListener('midimessage', handler as EventListener));
    };
  }, [enabled, deviceId]);
  return st;
}
