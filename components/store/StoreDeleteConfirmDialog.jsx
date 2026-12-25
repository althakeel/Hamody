'use client'

import { Trash2 } from 'lucide-react'

export default function StoreDeleteConfirmDialog({
  open = false,
  title = 'Delete products?',
  message = '',
  detail = '',
  confirmLabel = 'Delete',
  busy = false,
  onCancel,
  onConfirm,
}) {
  if (!open) return null

  return (
    <div
      className="fixed inset-0 z-[120] flex items-end justify-center bg-slate-950/50 p-0 sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="store-delete-title"
      lang="en"
      dir="ltr"
    >
      <button
        type="button"
        aria-label="Close"
        className="absolute inset-0"
        onClick={busy ? undefined : onCancel}
      />
      <div className="relative w-full max-w-md overflow-hidden rounded-t-3xl border border-slate-200 bg-white shadow-2xl sm:rounded-3xl">
        <div className="h-1.5 bg-red-600" />
        <div className="p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <Trash2 size={20} />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-red-600">Permanent delete</p>
              <h3 id="store-delete-title" className="mt-1 text-xl font-semibold text-slate-900">
                {title}
              </h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{message}</p>
              {detail ? (
                <p className="mt-3 rounded-xl bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800">
                  {detail}
                </p>
              ) : null}
            </div>
          </div>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={onCancel}
              disabled={busy}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Keep products
            </button>
            <button
              type="button"
              onClick={onConfirm}
              disabled={busy}
              className="rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
            >
              {busy ? 'Deleting...' : confirmLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
