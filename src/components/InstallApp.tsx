import { useInstall } from '../install';
import { Btn } from './ui';

export default function InstallApp({ quiet }: { quiet?: boolean }) {
  const { mode, install } = useInstall();
  if (mode === 'installed') return quiet ? null : <p className="text-mute">SightFlow is installed on this device and works offline.</p>;
  if (mode === 'prompt') return <Btn onClick={() => void install()}>Install app</Btn>;
  if (mode === 'ios') return <p className="text-sm text-mute">Install: tap <b>Share</b>, then <b>Add to Home Screen</b>.</p>;
  if (mode === 'mac') return <p className="text-sm text-mute">Install: choose <b>File</b>, then <b>Add to Dock</b>.</p>;
  return quiet ? null : <p className="text-mute">Open your browser's menu and look for "Install app" or "Add to Home screen". Chrome and Edge support it on every device.</p>;
}
