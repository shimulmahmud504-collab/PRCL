import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMsg = error instanceof Error ? error.message : String(error);
    let friendlyMsg = 'An unexpected terminal error occurred. Safe recovery is ready.';
    try {
      const parsed = JSON.parse(rawMsg);
      if (parsed && typeof parsed.error === 'string') {
        friendlyMsg = parsed.error.includes('permissions')
          ? 'Access restricted for the requested operation. Reload or sign in with an authorized account.'
          : parsed.error;
      }
    } catch {
      if (rawMsg && rawMsg.length < 180) {
        friendlyMsg = rawMsg;
      }
    }
    return { hasError: true, message: friendlyMsg };
  }

  componentDidCatch(error: unknown) {
    console.error('Terminal ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="h-dvh w-screen bg-[#121315] text-[#F1F3F5] flex items-center justify-center p-6">
          <div className="w-full max-w-sm bg-[#17181D] border border-[#282B34] rounded-2xl p-6 text-center space-y-4 shadow-2xl">
            <div className="w-12 h-12 rounded-2xl bg-[#FF5A65]/15 border border-[#FF5A65]/30 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-[#FF5A65]" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-white">Terminal Safe Recovery</h2>
              <p className="text-xs text-[#9CA3AF] leading-relaxed">{this.state.message}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="w-full h-11 rounded-xl bg-[#2AD365] hover:bg-[#22BF59] text-[#07140B] font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Restore Trading Terminal</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
