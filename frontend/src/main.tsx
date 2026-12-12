import {createRoot} from 'react-dom/client';
import {Component, type ReactNode} from 'react';
import App from './App.tsx';
import './index.css';

class AppErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main role="alert" className="p-6">
        <h1>Swachh Track could not display this page</h1>
        <button type="button" onClick={() => window.location.reload()}>Reload page</button>
      </main>
    );
  }
}

createRoot(document.getElementById('root')!).render(<AppErrorBoundary><App /></AppErrorBoundary>);
