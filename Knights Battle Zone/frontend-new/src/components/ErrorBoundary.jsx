import React from "react";
import { AlertTriangle, ArrowLeft, Home, RotateCcw } from "lucide-react";

/**
 * Route-aware React Error Boundary.
 * Prevents a single component exception from turning the entire app into a white screen,
 * and automatically resets error state when `resetKey` changes (e.g. Back/Forward navigation).
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null, prevResetKey: props.resetKey };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  static getDerivedStateFromProps(nextProps, prevState) {
    if (prevState.prevResetKey !== nextProps.resetKey) {
      return {
        prevResetKey: nextProps.resetKey,
        ...(prevState.hasError ? { hasError: false, error: null } : {}),
      };
    }
    return null;
  }

  componentDidCatch(error, errorInfo) {
    console.error("UI ErrorBoundary caught exception:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-[70vh] bg-[#F4F5F8] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl border border-[#E5E7EB] bg-white p-7 text-center shadow-sm space-y-4">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
              <AlertTriangle size={24} />
            </div>
            <div>
              <h2 className="font-heading text-xl font-extrabold text-[#0A0E1A]">
                Something went wrong on this view
              </h2>
              <p className="mt-1.5 text-xs text-[#5A6478] leading-relaxed">
                {this.state.error?.message || "An unexpected rendering error occurred."}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => {
                  this.setState({ hasError: false, error: null });
                  if (window.history.length > 1) {
                    window.history.back();
                  } else {
                    window.location.href = "/dashboard";
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-white px-4 py-2 text-xs font-semibold text-[#0A0E1A] hover:bg-[#F8FAFC] transition"
              >
                <ArrowLeft size={14} />
                Go Back
              </button>
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, error: null })}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#E5322D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#D32F2F] transition"
              >
                <RotateCcw size={14} />
                Retry View
              </button>
              <a
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#5A6478] hover:text-[#0A0E1A] transition"
              >
                <Home size={14} />
                Dashboard
              </a>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
