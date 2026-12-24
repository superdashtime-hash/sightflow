import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { Btn, Icon, LinkBtn, Logo, Page } from './components/ui';
import { LESSONS } from './music/lessons';
import { RHYTHM_PRESETS, findPreset, focusCfg, todayCfg, weakSkills } from './music/presets';
import type { DrillCfg } from './music/questions';
import { getState, useStore, type Mode } from './store';
import DrillView from './views/DrillView';
import Flow from './views/Flow';
import Home from './views/Home';
import LessonView from './views/LessonView';
import Onboarding from './views/Onboarding';
import Practice, { Builder } from './views/Practice';
import Progress from './views/Progress';
import RhythmPlay, { RhythmHub } from './views/Rhythm';
import SettingsView from './views/SettingsView';

// Hash routes never reach the server, so deep links cannot 404 on GitHub Pages.
const listen = (f: () => void) => {
  const go = () => {
    // Cross-fade between screens where the browser can.
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(() => flushSync(f)).ready.catch(() => {});
    else f();
  };
  addEventListener('hashchange', go);
  return () => removeEventListener('hashchange', go);
};
const useHash = () => useSyncExternalStore(listen, () => location.hash);
const TABS = [['learn', 'Learn'], ['practice', 'Practice'], ['rhythm', 'Rhythm'], ['progress', 'Progress'], ['settings', 'Settings']] as const;

function useTheme() {
  const theme = useStore((s) => s.settings.theme);
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const set = () => {
      const dark = theme === 'dark' || (theme === 'system' && mq.matches);
      document.documentElement.classList.toggle('dark', dark);
      document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#10131c' : '#f5f6f8');
    };
    set(); mq.addEventListener('change', set);
    return () => mq.removeEventListener('change', set);
  }, [theme]);
}
function useUpdate() {
  const [apply, setApply] = useState<(() => void) | null>(null);
  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
    void import('virtual:pwa-register').then(({ registerSW }) => {
      const update = registerSW({ immediate: true, onNeedRefresh: () => setApply(() => () => void update(true)) });
    });
  }, []);
  return apply;
}
/** Freeze a drill's settings when it opens so saving progress mid-drill does not restart it. */
function Play({ id, mode }: { id: string; mode: Mode }) {
  const d = useMemo((): { title: string; cfg: DrillCfg; length: number } | null => {
    const s = getState();
    if (id === 'today') return { title: 'Today\'s practice', cfg: todayCfg(s), length: s.profile.level === 2 ? 8 : 12 };
    if (id === 'weak') { const cfg = focusCfg(weakSkills(s)); return cfg && { title: 'Weak spots', cfg, length: 12 }; }
    const p = findPreset(id, s); if (p) return { title: p.name, cfg: p.cfg, length: p.cfg.shape === 'measure' ? 8 : 10 };
    const c = s.drills.find((x) => x.id === id); return c?.kind === 'read' ? { title: c.name, cfg: c.cfg, length: c.length } : null;
  }, [id]);
  return d ? <DrillView {...d} id={id} mode={mode} exit={id === 'today' ? '#/learn' : '#/practice'} /> : <Missing what={id === 'weak' ? 'No weak spots right now. Practice a bit more and check back.' : 'That drill no longer exists.'} />;
}
function RhythmById({ id }: { id: string }) {
  const p = useMemo(() => RHYTHM_PRESETS.find((x) => x.id === id) ?? getState().drills.find((d) => d.id === id && d.kind === 'rhythm'), [id]);
  return p ? <RhythmPlay name={p.name} cfg={p.cfg as (typeof RHYTHM_PRESETS)[number]['cfg']} /> : <Missing what="That rhythm drill no longer exists." />;
}
const Missing = ({ what }: { what: string }) => <Page title="Nothing here"><p className="mb-4">{what}</p><LinkBtn main href="#/practice">Go to Practice</LinkBtn></Page>;

export default function App() {
  useTheme();
  const update = useUpdate(), hash = useHash(), onboarded = useStore((s) => s.profile.onboarded);
  const [, view = 'learn', arg = '', extra = ''] = hash.split('/');
  useEffect(() => { window.scrollTo(0, 0); }, [hash]);
  if (!onboarded) return <Onboarding />;
  const lesson = view === 'lesson' ? LESSONS.find((l) => l.id === arg) : null;
  const full = view === 'play' || view === 'flow' || view === 'lesson' || (view === 'rhythm' && arg);
  const body = view === 'play' ? <Play key={arg + extra} id={arg} mode={extra === 'sprint' || extra === 'lives' ? extra : 'lesson'} /> : view === 'flow' ? <Flow /> : view === 'lesson' ? (lesson ? <LessonView key={arg} lesson={lesson} /> : <Missing what="That lesson does not exist." />)
    : view === 'rhythm' ? (arg ? <RhythmById key={arg} id={arg} /> : <RhythmHub />) : view === 'practice' ? <Practice /> : view === 'build' ? <Builder key={arg} start={arg === 'rhythm' ? 'rhythm' : 'read'} />
      : view === 'progress' ? <Progress /> : view === 'settings' ? <SettingsView /> : <Home />;
  if (full) return <main className="safe-x">{body}</main>;
  const tab = view === 'build' ? (arg === 'rhythm' ? 'rhythm' : 'practice') : TABS.some(([t]) => t === view) ? view : 'learn';
  return (
    <div className="shell">
      <nav aria-label="Main" className="nav">
        <div className="nav-brand"><Logo /><b className="text-lg">SightFlow</b></div>
        <ul>
          {TABS.map(([t, label]) => <li key={t}><a href={`#/${t}`} aria-current={tab === t ? 'page' : undefined}><span className="nav-icon"><Icon name={t} /></span><span>{label}</span></a></li>)}
        </ul>
      </nav>
      <main className="shell-main safe-x safe-top">{body}</main>
      {update && <div role="status" className="card fixed inset-x-4 bottom-24 z-30 mx-auto flex max-w-md items-center gap-3 p-3 shadow-lg md:bottom-6"><span className="flex-1">A new version is ready.</span><Btn main onClick={update}>Update</Btn></div>}
    </div>
  );
}
