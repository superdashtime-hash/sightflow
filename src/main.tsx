import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import './install';

class Boundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    return this.state.failed
      ? <div className="mx-auto max-w-md p-8"><h1 className="mb-2 text-3xl">Something broke</h1><p className="mb-4">Your progress is saved. Reloading usually fixes it.</p><button type="button" className="key key-main min-h-12 px-5 font-semibold" onClick={() => { location.hash = '#/learn'; location.reload(); }}>Reload</button></div>
      : this.props.children;
  }
}
createRoot(document.getElementById('root')!).render(<StrictMode><Boundary><App /></Boundary></StrictMode>);
