import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || '未知介面錯誤' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen flex items-center justify-center p-6"
          style={{ backgroundColor: '#151D2E', color: '#FFFFFF' }}
        >
          <div className="max-w-md w-full rounded-[28px] p-6 bg-[#1E293B] space-y-4 text-center shadow-2xl">
            <div className="text-base font-extrabold text-[#FB7185]">CloudTime 介面恢復模式</div>
            <div className="text-xs font-bold text-slate-300 break-all">{this.state.message}</div>
            <button
              onClick={() => window.location.reload()}
              className="px-5 py-2 rounded-full text-xs font-extrabold bg-[#2DD4BF] text-[#0F172A] cursor-pointer"
            >
              重新載入
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </React.StrictMode>,
);
