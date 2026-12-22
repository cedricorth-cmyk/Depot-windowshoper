import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: string }> {
  state = { error: '' };

  static getDerivedStateFromError(error: Error) {
    return { error: error.message };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="warning" role="alert">
        <p>⚠ Da ist etwas schiefgegangen: {this.state.error}</p>
        <button type="button" onClick={() => (location.href = location.pathname)}>Neu starten</button>
      </div>
    );
  }
}
