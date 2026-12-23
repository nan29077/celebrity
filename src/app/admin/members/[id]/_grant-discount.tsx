"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, initialActionState } from "@/components/form";
import { Field, Input } from "@/components/ui";
import { grantDiscountAction } from "@/lib/actions/admin-actions";

export function GrantDiscount({ memberId }: { memberId: string }) {
  const [state, action] = useActionState(grantDiscountAction, initialActionState);
  return (
    <form action={action} className="mt-4 space-y-3 border-t border-gray-100 pt-4">
      <input type="hidden" name="member_id" value={memberId} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="할인 잔액 지급(원)" required><Input type="number" inputMode="numeric" name="amount" min={100} max={1000000} required /></Field>
        <Field label="사유"><Input name="memo" maxLength={100} placeholder="예: 가입 이벤트" /></Field>
      </div>
      <SubmitButton size="sm">지급하기</SubmitButton>
      <FormMessage state={state} />
    </form>
  );
}
