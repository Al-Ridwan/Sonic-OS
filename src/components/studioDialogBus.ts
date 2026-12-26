export type ToastTone = 'info' | 'success' | 'warning' | 'danger';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

export interface ConfirmOptions {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: 'default' | 'danger';
}

export interface PendingConfirm extends ConfirmOptions {
  resolve: (accepted: boolean) => void;
}

type ToastListener = (item: ToastItem) => void;
type ConfirmListener = (req: PendingConfirm | null) => void;

const toastListeners = new Set<ToastListener>();
let confirmListener: ConfirmListener | null = null;
let nextToastId = 1;

export function showToast(message: string, tone: ToastTone = 'info'): void {
  const item: ToastItem = { id: nextToastId++, message, tone };
  toastListeners.forEach(fn => fn(item));
}

export function requestConfirm(options: ConfirmOptions): Promise<boolean> {
  if (!confirmListener) {
    return Promise.resolve(
      typeof window !== 'undefined' ? window.confirm(`${options.title}\n\n${options.message}`) : false
    );
  }
  return new Promise<boolean>(resolve => {
    confirmListener?.({ ...options, resolve });
  });
}

export function subscribeStudioDialogs(
  onToast: ToastListener,
  onConfirm: ConfirmListener
): () => void {
  toastListeners.add(onToast);
  confirmListener = onConfirm;
  return () => {
    toastListeners.delete(onToast);
    if (confirmListener === onConfirm) {
      confirmListener = null;
    }
  };
}
