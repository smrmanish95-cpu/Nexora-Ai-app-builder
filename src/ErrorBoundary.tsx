import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  parsedDetail: string | null;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      parsedDetail: null,
    };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const raw = error instanceof Error ? error.message : String(error);
    let parsedDetail: string | null = null;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && 'operationType' in parsed) {
        parsedDetail = `Firestore ${String(parsed.operationType)} failed at "${String(parsed.path || 'unknown')}": ${String(parsed.error || raw)}`;
      }
    } catch {
      // Not a JSON FirestoreErrorInfo payload
    }
    return {
      hasError: true,
      errorMessage: raw,
      parsedDetail,
    };
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#060918] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-[#0b1128] border border-rose-500/35 rounded-2xl p-6 space-y-4 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-rose-400" />
            </div>
            <div>
              <h1 className="text-base font-semibold text-white">Something went wrong</h1>
              <p className="text-xs text-slate-400">
                NEXORA encountered an unexpected workspace or database error.
              </p>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-[#060918] border border-rose-500/20 text-xs font-mono text-rose-300 break-words max-h-40 overflow-y-auto">
            {this.state.parsedDetail || this.state.errorMessage || 'Unknown error'}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, errorMessage: '', parsedDetail: null })}
              className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-[#131d42] hover:bg-[#1a2759] border border-indigo-500/30 cursor-pointer"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold text-white bg-blue-600 hover:bg-blue-500 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
