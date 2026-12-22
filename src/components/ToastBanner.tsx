import { CheckCircle2, Info, Trophy, AlertCircle, X } from 'lucide-react';

export interface ToastItem {
  id: string;
  tone: 'success' | 'celebrate' | 'info' | 'error';
  title: string;
  message: string;
}

export function ToastBanner({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      className="fixed bottom-4 left-4 right-4 sm:right-auto sm:left-6 sm:w-[380px] z-50 flex flex-col gap-2.5 pointer-events-none"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const toneClasses =
          toast.tone === 'celebrate'
            ? 'border-amber-500/50 bg-[#141822] text-amber-100'
            : toast.tone === 'success'
              ? 'border-emerald-500/40 bg-[#111722] text-emerald-100'
              : toast.tone === 'error'
                ? 'border-red-500/40 bg-[#1A1318] text-red-100'
                : 'border-blue-500/40 bg-[#111622] text-slate-100';

        const Icon =
          toast.tone === 'celebrate'
            ? Trophy
            : toast.tone === 'success'
              ? CheckCircle2
              : toast.tone === 'error'
                ? AlertCircle
                : Info;

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto rounded-lg border px-4 py-3 shadow-xl flex items-start gap-3 transition-transform ${toneClasses}`}
          >
            <Icon className="w-4 h-4 shrink-0 mt-0.5" />
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-white">{toast.title}</p>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">{toast.message}</p>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(toast.id)}
              className="text-slate-400 hover:text-white p-0.5 cursor-pointer"
              aria-label="إغلاق الإشعار"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
