import React, { useEffect } from 'react';
import { X, AlertCircle, CheckCircle2, Info } from 'lucide-react';

export function ArrobbaniCrest({ className = 'w-8 h-8' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/YPPA__1__3e80d26f.png"
      alt="Logo Yayasan Ponpes Arrobbani Wanasaba"
      referrerPolicy="no-referrer"
      className={`${className} object-contain`}
    />
  );
}

export function StatusTag({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'emerald' | 'amber' | 'rose' | 'sky' | 'neutral';
}) {
  const styles: Record<string, string> = {
    emerald: 'text-emerald-800 bg-emerald-50 border-emerald-200/75',
    amber: 'text-amber-800 bg-amber-50 border-amber-200/75',
    rose: 'text-rose-800 bg-rose-50 border-rose-200/75',
    sky: 'text-sky-800 bg-sky-50 border-sky-200/75',
    neutral: 'text-slate-700 bg-slate-100 border-slate-200/75',
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-xs font-medium border rounded ${styles[tone]} whitespace-nowrap shrink-0`}
    >
      {label}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      onClick={onClose}
    >
      <div
        className={`w-full ${maxWidth} bg-white border border-slate-200/75 rounded-xl shadow-xl overflow-hidden my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-slate-200/75">
          <div>
            <h3 className="text-lg font-semibold text-slate-900">{title}</h3>
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog"
            className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Hapus Data',
  onConfirm,
  onCancel,
  busy = false,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  busy?: boolean;
}) {
  return (
    <Modal open={open} onClose={onCancel} title={title} maxWidth="max-w-md">
      <p className="text-sm text-slate-600 leading-relaxed mb-6">{message}</p>
      <div className="flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300/75 rounded-lg hover:bg-slate-50 transition-colors"
        >
          Batal
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="px-4 py-2 text-sm font-medium text-white bg-rose-700 hover:bg-rose-800 rounded-lg transition-colors disabled:opacity-60"
        >
          {busy ? 'Memproses...' : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export interface ToastItem {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

export function ToastContainer({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (!toasts.length) return null;
  return (
    <div className="fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
          ) : t.type === 'error' ? (
            <AlertCircle className="w-4 h-4 text-rose-700 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-sky-700 shrink-0" />
          );
        const border =
          t.type === 'success'
            ? 'border-emerald-200/75'
            : t.type === 'error'
              ? 'border-rose-200/75'
              : 'border-slate-200/75';
        return (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 bg-white border ${border} rounded-lg px-4 py-3 shadow-lg`}
          >
            <div className="mt-0.5">{icon}</div>
            <p className="text-xs font-medium text-slate-800 flex-1 leading-relaxed">
              {t.message}
            </p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Tutup notifikasi"
              className="text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}: {
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className="border border-dashed border-slate-300/75 rounded-xl bg-white p-10 text-center">
      <h4 className="text-base font-semibold text-slate-900 mb-1.5">{title}</h4>
      <p className="text-sm text-slate-500 max-w-md mx-auto mb-5">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="px-4 py-2 text-sm font-medium text-white bg-emerald-800 hover:bg-emerald-900 rounded-lg transition-colors"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}
