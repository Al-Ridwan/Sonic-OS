import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import {
  subscribeStudioDialogs,
  type PendingConfirm,
  type ToastItem,
} from './studioDialogBus';

export const StudioDialogHost: React.FC = () => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [confirmReq, setConfirmReq] = useState<PendingConfirm | null>(null);

  useEffect(() => {
    return subscribeStudioDialogs(
      item => {
        setToasts(prev => [...prev.slice(-3), item]);
        window.setTimeout(() => {
          setToasts(prev => prev.filter(t => t.id !== item.id));
        }, 3600);
      },
      req => setConfirmReq(req)
    );
  }, []);

  useEffect(() => {
    if (!confirmReq) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        confirmReq.resolve(false);
        setConfirmReq(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirmReq]);

  const finishConfirm = (accepted: boolean) => {
    if (!confirmReq) return;
    const { resolve } = confirmReq;
    setConfirmReq(null);
    resolve(accepted);
  };

  return (
    <>
      {/* Glassmorphic Toast Stack */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="fixed top-[calc(4rem+env(safe-area-inset-top))] md:top-5 right-4 z-[90] flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"
        >
          {toasts.map(t => {
            const toneStyle =
              t.tone === 'success'
                ? 'border-emerald-400/50 bg-[#071a14]/95 text-emerald-100'
                : t.tone === 'warning'
                  ? 'border-amber-400/50 bg-[#1c1306]/95 text-amber-100'
                  : t.tone === 'danger'
                    ? 'border-rose-400/55 bg-[#1f0a10]/95 text-rose-100'
                    : 'border-cyan-400/50 bg-[#081224]/95 text-cyan-100';
            const Icon =
              t.tone === 'success'
                ? CheckCircle2
                : t.tone === 'warning' || t.tone === 'danger'
                  ? AlertTriangle
                  : Info;
            return (
              <div
                key={t.id}
                className={`pointer-events-auto panel-enter rounded-2xl border px-3.5 py-2.5 shadow-2xl backdrop-blur-md flex items-start gap-2.5 text-xs ${toneStyle}`}
              >
                <Icon className="w-4 h-4 shrink-0 mt-0.5" />
                <span className="flex-1 leading-snug">{t.message}</span>
                <button
                  type="button"
                  aria-label="Dismiss notification"
                  onClick={() => setToasts(prev => prev.filter(x => x.id !== t.id))}
                  className="p-0.5 rounded-md opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })}
        </div>
      )}

      {/* Studio Confirmation Modal */}
      {confirmReq && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="sonic-confirm-title"
          className="fixed inset-0 z-[95] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => finishConfirm(false)}
        >
          <div
            className="panel-enter glass w-full max-w-md rounded-2xl p-5 space-y-4 border border-cyan-400/40 shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center border ${
                  confirmReq.tone === 'danger'
                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-300'
                    : 'bg-cyan-500/15 border-cyan-400/40 text-cyan-300'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1 min-w-0">
                <h2 id="sonic-confirm-title" className="text-sm font-bold text-white">
                  {confirmReq.title}
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed">{confirmReq.message}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => finishConfirm(false)}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-700 bg-slate-900/80 hover:border-slate-500 text-xs font-semibold text-slate-200 transition cursor-pointer"
              >
                {confirmReq.cancelLabel ?? 'Cancel'}
              </button>
              <button
                type="button"
                autoFocus
                onClick={() => finishConfirm(true)}
                className={`min-h-[40px] px-4 py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  confirmReq.tone === 'danger'
                    ? 'border-rose-400/70 bg-rose-500/25 hover:bg-rose-500/35 text-rose-100'
                    : 'btn-neon'
                }`}
              >
                {confirmReq.confirmLabel ?? 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
