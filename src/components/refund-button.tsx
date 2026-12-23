"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, initialActionState } from "@/components/form";
import { Dialog } from "@/components/ui/dialog";
import { Button, Field, Input } from "@/components/ui";
import { refundAction } from "@/lib/actions/payment-actions";

/** 결제 또는 마켓 구매의 환불. 사유를 적고 한 번 더 확인한 뒤 처리한다. */
export function RefundButton({ kind, id, title, notice }: { kind: "payment" | "market"; id: string; title: string; notice: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState(refundAction, initialActionState);
  return (
    <>
      <Button type="button" size="sm" variant="outline" aria-haspopup="dialog" onClick={() => setOpen(true)}>환불</Button>
      {open && !state.ok && (
        <Dialog className="sm:max-w-md" label="환불 확인" onClose={() => setOpen(false)}>
          <p className="font-bold">{title}</p>
          <p className="mt-2 break-keep text-sm text-gray-600">{notice}</p>
          <form action={action} className="mt-4 space-y-3">
            <input type="hidden" name="kind" value={kind} />
            <input type="hidden" name="target_id" value={id} />
            <Field label="환불 사유" required><Input name="reason" maxLength={200} required /></Field>
            <FormMessage state={state} />
            <SubmitButton variant="danger" className="w-full">환불 처리</SubmitButton>
          </form>
        </Dialog>
      )}
    </>
  );
}
