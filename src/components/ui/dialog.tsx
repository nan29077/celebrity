"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/cn";

type Props = {
  label: string;
  title?: ReactNode;
  padded?: boolean;
  onClose: () => void;
  children: ReactNode;
  className?: string;
};

export function Dialog({ label, title, onClose, children, className, padded = true }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-label={label}
      onCancel={onClose}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}
      className={cn(
        "m-auto mb-0 max-h-[94dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-3xl bg-white p-0 text-[var(--ink)] shadow-2xl sm:mb-auto sm:max-w-lg sm:max-h-[90dvh] sm:rounded-3xl backdrop:bg-[#24182680] backdrop:backdrop-blur-sm",
        className,
      )}
    >
      <div className="pb-[env(safe-area-inset-bottom)]">
        <div className="sticky top-0 z-10 flex items-start gap-3 border-b border-gray-100 bg-white px-4 py-4 sm:px-6">
          <div className="min-w-0 flex-1 self-center text-lg font-bold leading-snug">
            {title ?? <h2>{label}</h2>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            className="-my-2 -mr-2 grid h-11 w-11 shrink-0 place-items-center rounded-full text-gray-600 hover:bg-accent-50 hover:text-accent-700"
          >
            <X size={20} />
          </button>
        </div>
        {padded ? <div className="p-4 sm:p-6">{children}</div> : children}
      </div>
    </dialog>
  );
}
