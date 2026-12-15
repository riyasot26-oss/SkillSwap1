import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useSkillSwap, type ToastType } from '../context/SkillSwapContext.tsx';

const TOAST_STYLES: Record<
  ToastType,
  {
    container: string;
    label: string;
    Icon: typeof CheckCircle2;
  }
> = {
  success: {
    container:
      'border-emerald-200 bg-white text-slate-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-slate-100',
    label: 'Success',
    Icon: CheckCircle2,
  },
  error: {
    container:
      'border-red-200 bg-white text-slate-900 dark:border-red-800 dark:bg-slate-900 dark:text-slate-100',
    label: 'Error',
    Icon: AlertCircle,
  },
  info: {
    container:
      'border-slate-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
    label: 'Notice',
    Icon: Info,
  },
};

const ICON_COLORS: Record<ToastType, string> = {
  success: 'text-emerald-700 dark:text-emerald-400',
  error: 'text-red-700 dark:text-red-400',
  info: 'text-teal-700 dark:text-teal-400',
};

export function ToastContainer() {
  const { toasts, dismissToast } = useSkillSwap();

  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-label="Notifications"
      className="fixed bottom-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2 px-4 sm:px-0 pointer-events-none"
    >
      {toasts.map((toast) => {
        const { container, label, Icon } = TOAST_STYLES[toast.type];
        return (
          <div
            key={toast.id}
            role={toast.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border p-3.5 shadow-lg transition-all duration-150 ${container}`}
          >
            <Icon
              className={`mt-0.5 h-5 w-5 shrink-0 ${ICON_COLORS[toast.type]}`}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{label}</p>
              <p className="mt-0.5 text-sm text-slate-900 dark:text-slate-100 leading-snug">
                {toast.message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="rounded-md p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 dark:focus-visible:outline-teal-400 cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
