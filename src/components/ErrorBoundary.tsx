import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#030405] p-6 text-white">
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#121417] p-6 text-center">
            <h1 className="font-display text-xl font-extrabold text-white">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-neutral-400">
              {this.state.message.startsWith('{')
                ? 'A database permission or connection error occurred. Please sign in or refresh.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
              className="mt-5 inline-flex min-h-[42px] cursor-pointer items-center justify-center rounded-md bg-[#e50914] px-5 text-sm font-semibold text-white hover:bg-[#ff1744]"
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
