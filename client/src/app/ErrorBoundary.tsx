import { Component, type ErrorInfo, type ReactNode } from 'react';

/**
 * App-level error boundary (spec §2.2). Catches render errors so a single broken
 * surface degrades to a recoverable message instead of a white screen (§4.4).
 */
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

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[EcoTank] render error', error, info.componentStack);
  }

  render(): ReactNode {
    if (this.state.error) {
      return (
        <div role="alert" className="flex h-full flex-col items-center justify-center gap-3 p-8 text-center">
          <h1 className="font-display text-xl font-bold text-ink">Something went wrong</h1>
          <p className="max-w-md text-sm text-inkMuted">
            An unexpected error interrupted this screen. Reloading usually fixes it; your saved
            designs are unaffected.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="rounded-md bg-water500 px-4 py-2 text-sm font-semibold text-white transition-base ease-organic hover:bg-water700"
          >
            Reload
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
