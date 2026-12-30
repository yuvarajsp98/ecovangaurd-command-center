import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastMessage } from '../types/fleet';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-20 right-4 z-[90] flex w-[min(360px,calc(100vw-2rem))] flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const style =
          toast.variant === 'success'
            ? {
                border: 'border-emerald-500/40',
                icon: <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />,
                bar: 'bg-emerald-500',
              }
            : toast.variant === 'error'
              ? {
                  border: 'border-red-500/50',
                  icon: <XCircle className="h-4 w-4 text-red-400 shrink-0" />,
                  bar: 'bg-red-500',
                }
              : toast.variant === 'warning'
                ? {
                    border: 'border-amber-500/45',
                    icon: <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0" />,
                    bar: 'bg-amber-500',
                  }
                : {
                    border: 'border-cyan-500/40',
                    icon: <Info className="h-4 w-4 text-cyan-400 shrink-0" />,
                    bar: 'bg-cyan-500',
                  };

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto relative overflow-hidden rounded-xl border ${style.border} glass-card shadow-2xl px-3.5 py-3 flex items-start gap-3 transition-all`}
          >
            <div className={`absolute left-0 top-0 bottom-0 w-1 ${style.bar}`} />
            <div className="mt-0.5 pl-1">{style.icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold leading-tight text-slate-900 dark:text-slate-100">
                {toast.title}
              </p>
              {toast.description && (
                <p className="mt-1 text-xs leading-snug text-slate-600 dark:text-slate-400">
                  {toast.description}
                </p>
              )}
            </div>
            <button
              onClick={() => onDismiss(toast.id)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-500/15 hover:text-slate-200"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
