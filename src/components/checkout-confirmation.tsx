"use client";

import { Gift, Landmark } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui";
import { formatKRW } from "@/lib/money";
import type { CheckoutDraft } from "@/lib/payment/draft";

export function CheckoutConfirmation({ draft, onClose }: { draft: CheckoutDraft; onClose: () => void }) {
  const bank = draft.method === "가상계좌";
  const Icon = bank ? Landmark : Gift;
  return (
    <Dialog label="결제 정보 확인" onClose={onClose} className="sm:max-w-md">
      <div className="space-y-5">
        <div className="flex items-center gap-3 rounded-2xl bg-accent-50 p-4 text-accent-700">
          <Icon size={24} />
          <strong>{draft.method} 결제</strong>
          <span className="ml-auto rounded-full bg-white px-3 py-1 text-xs font-bold">결제 전</span>
        </div>
        <dl className="grid grid-cols-[auto_1fr] items-center gap-x-4 gap-y-3 text-sm [&_dd]:text-right [&_dd]:font-semibold [&_dt]:text-gray-500">
          <dt>주문 내역</dt><dd className="break-keep">{draft.title}</dd>
          {draft.detail && <><dt>{bank ? "입금 정보" : "상품권"}</dt><dd>{draft.detail}</dd></>}
          <dt>주문 번호</dt><dd className="text-xs tabular-nums">{draft.id.slice(0, 13).toUpperCase()}</dd>
          <dt>총 결제 금액</dt><dd className="text-xl font-extrabold text-accent-700">{formatKRW(draft.amount)}</dd>
        </dl>
        <p className="break-keep border-t pt-4 text-sm leading-relaxed text-gray-600">
          주문 정보가 저장되었습니다. 아직 결제사 승인이나 금액 청구는 이루어지지 않았습니다.
        </p>
        <Button type="button" className="w-full" size="lg" onClick={onClose}>확인</Button>
      </div>
    </Dialog>
  );
}
