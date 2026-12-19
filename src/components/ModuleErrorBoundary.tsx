import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ModuleErrorBoundaryProps {
  resetKey: string;
  children: React.ReactNode;
}

interface ModuleErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ModuleErrorBoundary extends React.Component<
  ModuleErrorBoundaryProps,
  ModuleErrorBoundaryState
> {
  constructor(props: ModuleErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ModuleErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Unexpected error while loading this studio module.',
    };
  }

  componentDidUpdate(prevProps: ModuleErrorBoundaryProps): void {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, errorMessage: '' });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="glass rounded-2xl p-6 border border-rose-500/40 space-y-3 max-w-lg mx-auto my-8">
          <div className="flex items-center gap-2 text-rose-300 font-bold text-sm">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>Studio Module Encountered an Error</span>
          </div>
          <p className="text-xs text-slate-300 font-mono break-words">
            {this.state.errorMessage}
          </p>
          <p className="text-xs text-slate-400">
            Other SONIC.OS tools are unaffected. Try reloading this module or switching tabs.
          </p>
          <button
            onClick={() => this.setState({ hasError: false, errorMessage: '' })}
            className="btn-neon px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reload Module
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
