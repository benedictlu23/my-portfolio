import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F7F6F2] px-6 py-16 text-[#141413] dark:bg-[#111211] dark:text-[#E7E5E0]">
          <div className="mx-auto max-w-xl border border-[#E5E2DC] bg-white p-8 dark:border-[#2A2D2A] dark:bg-[#191B19]">
            <p className="font-mono text-xs text-[#57534E] dark:text-[#A8A29E]">
              Application Notice
            </p>
            <h1 className="mt-2 font-serif text-2xl font-medium">
              Unable to render this view
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#57534E] dark:text-[#A8A29E]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 bg-[#1E4D3B] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#15382B] dark:bg-[#6EE7B7] dark:text-[#111211]"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
