import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  parsedDetails: Record<string, unknown> | null;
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
      parsedDetails: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let parsed: Record<string, unknown> | null = null;
    try {
      parsed = JSON.parse(error.message);
    } catch {
      parsed = null;
    }
    return {
      hasError: true,
      errorMessage: error.message,
      parsedDetails: parsed,
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 text-red-700 mb-4">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold font-display">Database Operation Interrupted</h2>
            </div>
            <p className="text-sm text-slate-600 mb-4">
              Royal PG encountered a security or connectivity error while syncing with Firestore.
            </p>
            {this.state.parsedDetails ? (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs font-mono text-slate-700 space-y-1 mb-5 overflow-x-auto">
                <div>Operation: {String(this.state.parsedDetails.operationType || 'unknown')}</div>
                <div>Collection Path: {String(this.state.parsedDetails.path || 'N/A')}</div>
                <div>Reason: {String(this.state.parsedDetails.error || 'Permission denied')}</div>
              </div>
            ) : (
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 text-xs font-mono text-slate-700 mb-5 break-words">
                {this.state.errorMessage}
              </div>
            )}
            <button
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 bg-blue-950 text-white text-sm font-semibold rounded-xl hover:bg-blue-900 transition-colors flex items-center justify-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Reload Royal PG</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
