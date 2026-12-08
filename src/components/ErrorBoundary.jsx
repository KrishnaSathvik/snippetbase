import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { error: null };

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (import.meta.env?.DEV) console.error(error, info?.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto max-w-lg px-4 py-24 text-center">
        <h1 className="text-2xl font-semibold tracking-tight">Something went wrong</h1>
        <p className="mt-2 text-muted">This page hit an unexpected error. Reloading usually fixes it; your library is safe in this browser.</p>
        <div className="mt-6 flex justify-center gap-2">
          <button type="button" className="btn-primary" onClick={() => window.location.reload()}>Reload page</button>
          <a href="/" className="btn-secondary">Go home</a>
        </div>
        {import.meta.env?.DEV && <pre className="mt-6 overflow-auto rounded-lg bg-raised p-3 text-left text-xs">{String(this.state.error)}</pre>}
      </div>
    );
  }
}
