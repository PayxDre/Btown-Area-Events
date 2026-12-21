"use client";
import { useEffect, useRef } from "react";
import { X } from "lucide-react";

export function Dialog({ title, onClose, children, footer, side }: { title: string; onClose: () => void; children: React.ReactNode; footer?: React.ReactNode; side?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); return () => d?.close(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onCancel={(e) => { e.preventDefault(); onClose(); }} onClick={(e) => { if (e.target === ref.current) onClose(); }}
      className={`fixed inset-x-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-2xl bg-card text-ink sm:mx-auto ${side ? "sm:mt-0 sm:mr-0 sm:h-dvh sm:max-h-none sm:max-w-md sm:rounded-none" : "sm:my-auto sm:max-w-2xl sm:rounded-2xl"}`}>
      <div className={`flex max-h-[92dvh] flex-col ${side ? "sm:h-dvh sm:max-h-none" : ""}`}>
        <div className="flex items-center justify-between gap-2 border-b border-line py-1.5 pr-2 pl-5"><p className="truncate font-display font-bold">{title}</p>
          <button type="button" onClick={onClose} aria-label="Close" className="grid size-11 shrink-0 place-items-center rounded-full hover:bg-paper"><X aria-hidden /></button></div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
        {footer && <div className="flex gap-2 border-t border-line p-3">{footer}</div>}
      </div>
    </dialog>
  );
}
