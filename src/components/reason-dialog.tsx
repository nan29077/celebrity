"use client";

import { useState } from "react";
import { SubmitButton } from "@/components/form";
import { Textarea } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";

/** 반려, 판매 중지, 수정 요청처럼 상대에게 전할 이유가 필요한 처리에 쓴다. */
export function ReasonDialog({ action, fields, label, title, description, placeholder, confirm = label, className }: {
  action: (fd: FormData) => Promise<void>;
  fields: Record<string, string>;
  label: string;
  title: string;
  description?: string;
  placeholder: string;
  confirm?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)}
        className={cn("min-h-11 rounded-full border border-red-200 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50", className)}>
        {label}
      </button>
      {open && (
        <Dialog className="sm:max-w-md" label={title} onClose={() => setOpen(false)}>
          <form action={async (fd) => { await action(fd); setOpen(false); }} className="space-y-4 whitespace-normal text-left">
            {description && <p className="break-keep text-sm text-gray-600">{description}</p>}
            {Object.entries(fields).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
            <Textarea name="reason" aria-label="사유" rows={4} maxLength={300} required placeholder={placeholder} />
            <div className="flex gap-2">
              <button type="button" onClick={() => setOpen(false)} className="min-h-11 flex-1 rounded-full border border-gray-300 text-sm font-semibold text-gray-700">닫기</button>
              <SubmitButton className="min-h-11 flex-1">{confirm}</SubmitButton>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
