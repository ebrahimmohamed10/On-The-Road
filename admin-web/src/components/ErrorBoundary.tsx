import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: null,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || "Unexpected application error",
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Admin dashboard error boundary caught:", error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: null });
    window.location.assign("/");
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isAr =
      typeof window !== "undefined" &&
      (localStorage.getItem("otr_admin_lang") ?? "ar") === "ar";

    return (
      <div
        dir={isAr ? "rtl" : "ltr"}
        className="min-h-screen bg-[#F4F6FA] flex items-center justify-center p-6"
      >
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm max-w-md w-full p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <h1 className="text-lg font-bold text-[#0B1736]">
              {isAr
                ? "حدث خطأ غير متوقع في الصفحة"
                : "Something went wrong"}
            </h1>
            <p className="text-xs text-slate-500 leading-relaxed">
              {isAr
                ? "تم منع ظهور شاشة بيضاء لحماية بياناتك. يمكنك إعادة تحميل الصفحة أو العودة للرئيسية."
                : "We caught an unexpected error to prevent a blank screen. You can reload the page or return home."}
            </p>
          </div>

          {this.state.errorMessage && (
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] font-mono text-slate-600 break-words text-start">
              {this.state.errorMessage}
            </div>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1736] text-white text-xs font-semibold hover:bg-[#142552] cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>{isAr ? "إعادة تحميل" : "Reload Page"}</span>
            </button>

            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Home className="w-3.5 h-3.5" />
              <span>{isAr ? "العودة للرئيسية" : "Go Home"}</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
