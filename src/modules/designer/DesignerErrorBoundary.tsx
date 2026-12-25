import { Component, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error): void {
    console.error('TOC LAB render error', error);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div className="page-scroll">
          <div className="page-wrap">
            <div className="panel" style={{ padding: 20 }}>
              <h2 className="section-title">Something went wrong on this page</h2>
              <p className="section-sub" style={{ marginBottom: 12 }}>
                The error was caught so the rest of the app stays usable. Your saved projects are not affected.
              </p>
              <pre className="mono small" style={{ whiteSpace: 'pre-wrap', color: 'var(--red)' }}>{this.state.error.message}</pre>
              <button className="btn btn-primary" style={{ marginTop: 12 }} onClick={() => this.setState({ error: null })}>Try again</button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
