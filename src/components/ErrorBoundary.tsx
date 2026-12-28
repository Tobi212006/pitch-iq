import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected rendering error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('UI ErrorBoundary caught error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#EEF2F7] px-6 text-center text-[#0A1628]">
          <div className="max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-8 shadow-xl">
            <h1 className="font-display text-3xl font-extrabold text-[#0A1628]">Display interrupted</h1>
            <p className="text-sm text-slate-600">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#0A1628] px-4 py-2 text-xs font-bold text-white transition-colors hover:bg-[#132C4A]"
            >
              Reload PitchIQ
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
