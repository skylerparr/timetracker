import { Component, StrictMode, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { socket } from './api/socket';
import { App } from './App';
import { ErrorMessage } from './components/ui/Feedback';
import { DataProvider } from './state/DataProvider';
import './styles/global.css';

/** Last-resort boundary so a render bug shows a message instead of a blank page. */
class ErrorBoundary extends Component<{ children: ReactNode }, { error: unknown }> {
  state = { error: null as unknown };
  static getDerivedStateFromError(error: unknown) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '2rem' }}>
          <ErrorMessage error={this.state.error} onRetry={() => location.reload()} />
        </div>
      );
    }
    return this.props.children;
  }
}

socket.connect();
window.addEventListener('online', () => socket.reconnectNow());
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') socket.reconnectNow();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <DataProvider>
        <App />
      </DataProvider>
    </ErrorBoundary>
  </StrictMode>,
);
