import React from 'react';
import { getFirebaseUpgradeHint } from '../lib/firebase';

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

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('Pompeii ErrorBoundary:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const upgradeHint = getFirebaseUpgradeHint(this.state.message);
    let readable = this.state.message;
    try {
      const parsed = JSON.parse(this.state.message) as { error?: string };
      if (parsed?.error) readable = parsed.error;
    } catch {
      // Plain error string
    }

    return (
      <div className="min-h-screen flex items-center justify-center bg-[#F6F6F3] dark:bg-[#0E0F12] px-6">
        <div className="max-w-md w-full bg-white dark:bg-[#16181D] border border-[#E5E5E0] dark:border-[#262A33] rounded-xl p-8">
          <h1 className="font-display text-xl font-semibold text-[#141517] dark:text-[#F3F4F6]">
            Something went wrong
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[#5E626A] dark:text-[#9CA3AF]">
            {readable}
          </p>
          {upgradeHint && (
            <p className="mt-3 text-xs text-amber-700 dark:text-amber-400">
              Free daily Firestore quota reached. It resets at midnight Pacific, or review your database plan in Firebase Console.
            </p>
          )}
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 px-4 py-2 text-sm font-medium rounded-lg bg-[#141517] text-white dark:bg-[#F3F4F6] dark:text-[#111317] hover:opacity-90 transition-opacity cursor-pointer"
          >
            Reload storefront
          </button>
        </div>
      </div>
    );
  }
}
