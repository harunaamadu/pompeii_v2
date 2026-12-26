import { AlertCircle, AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';

export type ToastVariant = 'success' | 'error' | 'warning' | 'info';

export interface ToastItem {
  id: string;
  message: string;
  variant: ToastVariant;
  actionLabel?: string;
  onAction?: () => void;
  durationMs?: number;
  exiting?: boolean;
}

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
  onPause?: (id: string) => void;
  onResume?: (id: string) => void;
}

const VARIANT_STYLES: Record<
  ToastVariant,
  { icon: typeof CheckCircle2; accent: string; bar: string; ring: string }
> = {
  success: {
    icon: CheckCircle2,
    accent: 'text-emerald-600 dark:text-emerald-400',
    bar: 'bg-emerald-500 dark:bg-emerald-400',
    ring: 'bg-emerald-500/10 dark:bg-emerald-400/15',
  },
  error: {
    icon: AlertCircle,
    accent: 'text-rose-600 dark:text-rose-400',
    bar: 'bg-rose-500 dark:bg-rose-400',
    ring: 'bg-rose-500/10 dark:bg-rose-400/15',
  },
  warning: {
    icon: AlertTriangle,
    accent: 'text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500 dark:bg-amber-400',
    ring: 'bg-amber-500/10 dark:bg-amber-400/15',
  },
  info: {
    icon: Info,
    accent: 'text-sky-600 dark:text-sky-400',
    bar: 'bg-sky-500 dark:bg-sky-400',
    ring: 'bg-sky-500/10 dark:bg-sky-400/15',
  },
};

export function ToastContainer({ toasts, onDismiss, onPause, onResume }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-5 sm:bottom-5 z-[80] flex flex-col gap-2.5 sm:w-full sm:max-w-sm pointer-events-none"
      aria-live="polite"
      aria-relevant="additions"
    >
      {toasts.map((item) => {
        const { icon: Icon, accent, bar, ring } = VARIANT_STYLES[item.variant];
        const duration = item.durationMs ?? 3600;
        return (
          <div
            key={item.id}
            role={item.variant === 'error' ? 'alert' : 'status'}
            onMouseEnter={() => onPause?.(item.id)}
            onMouseLeave={() => onResume?.(item.id)}
            className={`group pointer-events-auto relative overflow-hidden flex items-start gap-3 px-4 py-3 rounded-xl bg-white/95 dark:bg-[#1A1D24]/95 backdrop-blur-md border border-[#E5E5E0] dark:border-[#2C313C] shadow-[0_12px_32px_-8px_rgba(20,21,23,0.18)] dark:shadow-[0_14px_36px_-8px_rgba(0,0,0,0.55)] text-[#141517] dark:text-[#F3F4F6] transition-transform duration-200 hover:-translate-y-0.5 ${
              item.exiting ? 'toast-exit pointer-events-none' : 'toast-enter'
            }`}
          >
            <span
              className={`toast-icon-pop flex items-center justify-center w-6 h-6 rounded-full shrink-0 ${ring}`}
              aria-hidden="true"
            >
              <Icon className={`w-3.5 h-3.5 ${accent}`} />
            </span>
            <div className="flex-1 min-w-0 pt-0.5">
              <p className="text-xs font-medium leading-snug">{item.message}</p>
              {item.actionLabel && item.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    item.onAction?.();
                    onDismiss(item.id);
                  }}
                  className="mt-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-400 hover:underline cursor-pointer transition-colors"
                >
                  {item.actionLabel}
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => onDismiss(item.id)}
              aria-label="Dismiss notification"
              className="p-1 -mr-1 -mt-0.5 rounded-md text-[#7A7F87] hover:text-[#141517] hover:bg-black/5 dark:text-[#8E95A2] dark:hover:text-white dark:hover:bg-white/10 shrink-0 cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <div
              className={`toast-progress-bar absolute bottom-0 left-0 right-0 h-[2px] ${bar} opacity-75`}
              style={{ animationDuration: `${duration}ms` }}
              aria-hidden="true"
            />
          </div>
        );
      })}
    </div>
  );
}
