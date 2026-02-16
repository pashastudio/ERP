import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error:", error, errorInfo);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
          <div className="bg-white p-10 rounded-3xl shadow-2xl border border-red-100 max-w-lg w-full">
            <div className="bg-red-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6">
               <AlertTriangle size={40} className="text-red-600" />
            </div>
            <h1 className="text-2xl font-black text-slate-800 mb-2">Something went wrong</h1>
            <p className="text-slate-500 mb-8 font-medium">
              The application encountered an unexpected error and couldn't continue.
            </p>
            
            <div className="bg-slate-50 rounded-xl p-4 mb-8 text-left border border-slate-200">
               <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Error Message</p>
               <p className="text-xs font-mono text-red-700 break-words">
                  {this.state.error?.message || "Unknown Runtime Error"}
               </p>
            </div>

            <button 
              onClick={() => window.location.reload()}
              className="w-full bg-slate-900 text-white font-bold py-4 rounded-xl shadow-lg hover:bg-slate-800 flex items-center justify-center transition-all active:scale-95"
            >
              <RefreshCw size={20} className="mr-2" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    // @ts-ignore - Stubborn environment typing issue
    return this.props.children;
  }
}

export default ErrorBoundary;