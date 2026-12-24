import { useSyncExternalStore } from 'react';

interface InstallEvent extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: string }> }
let ev: InstallEvent | null = null;
const subs = new Set<() => void>(), ping = () => subs.forEach((f) => f());
// Registered at import time: the browser may fire this before React mounts.
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); ev = e as InstallEvent; ping(); });
window.addEventListener('appinstalled', () => { ev = null; ping(); });

const standalone = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
const iOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const macSafari = !iOS && /^((?!chrome|android|crios|fxios|edg).)*safari/i.test(navigator.userAgent);

export function useInstall() {
  const can = useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => !!ev);
  const mode = standalone() ? 'installed' : can ? 'prompt' : iOS ? 'ios' : macSafari ? 'mac' : 'none';
  return { mode, install: async () => { const e = ev; if (!e) return; ev = null; await e.prompt(); await e.userChoice; ping(); } } as const;
}
