import React from "react";
import { Trash2, X, ShieldAlert, Loader2 } from "lucide-react";

export default function ConfirmDeleteModal({
  isOpen,
  onClose,
  onConfirm,
  title = "Permanently Delete Item?",
  itemName = "",
  itemType = "Item",
  itemId = null,
  warningMessage = "This action is permanent and cannot be undone. All associated telemetry, logs, and student records will be permanently purged.",
  loading = false,
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-[#0A0E1A]/45 backdrop-blur-xs">
      <div className="absolute inset-0" onClick={loading ? undefined : onClose} />

      <div
        className="relative z-10 w-full max-w-[min(440px,calc(100vw-2rem))] max-h-[82dvh] overflow-y-auto rounded-2xl border border-[#E5E7EB] border-t-4 border-t-[#E5322D] bg-white p-6 text-left text-[#0A0E1A] shadow-2xl space-y-5"
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top header with close button */}
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#FECACA] bg-[#FEF2F2] text-[#E5322D]">
              <ShieldAlert className="h-5 w-5" />
            </div>
            <div>
              <span className="inline-block rounded-full border border-[#FECACA] bg-[#FEF2F2] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#B91C1C]">
                Irreversible Action
              </span>
              <h3 className="font-heading text-lg font-bold tracking-tight text-[#0A0E1A] mt-1">
                {title}
              </h3>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            aria-label="Close modal"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#E5E7EB] bg-white text-[#5A6478] transition hover:bg-[#F8FAFC] hover:text-[#0A0E1A]"
          >
            <X size={16} />
          </button>
        </div>

        {/* Content & Warning details */}
        <div className="rounded-xl border border-[#E5E7EB] bg-[#F8FAFC] p-4 space-y-2.5 text-xs">
          <p className="text-[#5A6478]">
            Are you sure you want to permanently delete this {itemType}?
          </p>
          <div className="flex items-center justify-between rounded-xl border border-[#FECACA] bg-[#FEF2F2] p-3 font-semibold text-sm text-[#991B1B]">
            <span className="truncate pr-2">{itemName || `${itemType} #${itemId}`}</span>
            {itemId && (
              <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-white border border-[#FECACA] text-[#B91C1C] ml-2 shrink-0">
                #{itemId}
              </span>
            )}
          </div>
          <p className="text-[11px] leading-relaxed text-[#B91C1C] font-medium">
            {warningMessage}
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2 border-t border-[#E5E7EB]">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-[#E5E7EB] bg-white px-4 py-2.5 text-xs font-semibold text-[#0A0E1A] transition hover:bg-[#F8FAFC]"
          >
            Cancel
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl bg-[#E5322D] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#D32F2F] transition shadow-sm disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 size={14} className="animate-spin" />
                Deleting...
              </>
            ) : (
              <>
                <Trash2 size={14} />
                Permanently Delete
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
