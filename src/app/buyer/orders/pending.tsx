"use client";

import { useActionState } from "react";
import { buyLiveProductAction, type LiveOrderState } from "@/lib/actions/order-actions";
import type { PendingCharge } from "@/lib/payment/point-charge";
import { formatDateTime } from "@/lib/date";
import { formatKRW } from "@/lib/money";
import { Button } from "@/components/ui";

export function PendingLiveOrder({ id, name, pending, enabled }: {
  id: string; name: string; pending: PendingCharge | null; enabled: boolean;
}) {
  const [state, action, busy] = useActionState<LiveOrderState, FormData>(buyLiveProductAction, { ok: false, message: "" });
  return (
    <article className="ws-card mb-4 border border-accent-200 bg-white p-5 text-sm">
      <h2 className="font-bold text-gray-900">{name} · {pending ? "입금 대기" : "입금 기한 만료"}</h2>
      {pending && (
        <div className="mt-2 space-y-1 break-words">
          <p className="font-bold text-accent-700">{formatKRW(pending.amount)} · 테스트 가상계좌</p>
          <p>{pending.bank} {pending.account} · {pending.holder}</p>
          <p>입금 기한 {formatDateTime(pending.dueDate, { dateStyle: "medium", timeStyle: "short" })}</p>
          <p className="text-gray-600">실제 송금은 하지 마세요. 방송 중에만 주문할 수 있으며 입금 확인 시 가격과 재고를 다시 확인합니다.</p>
        </div>
      )}
      <form action={action} className="mt-3 flex flex-wrap gap-2">
        <input type="hidden" name="paymentId" value={id} />
        {pending && enabled && <Button type="submit" name="method" value="confirm" size="sm" disabled={busy}>테스트 입금 완료</Button>}
        <Button type="submit" name="method" value="cancel" size="sm" variant="outline" disabled={busy}>{pending ? "입금 요청 취소" : "만료된 요청 닫기"}</Button>
      </form>
      {!state.ok && state.message && <p role="alert" className="mt-2 text-red-700">{state.message}</p>}
    </article>
  );
}
