"use client";

import { confirmPaymentAction } from "@/lib/actions/payment-actions";
import { Card } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { formatKRW } from "@/lib/money";

/**
 * 돈이 오가지 않는 결제창. 테스트 결제와 최고관리자의 예산 등록(internal)에 쓴다.
 */
export function MockCheckout({
  paymentId,
  amount,
  orderName,
  internal = false,
}: {
  paymentId: string;
  amount: number;
  orderName: string;
  internal?: boolean;
}) {
  return (
    <Card className="rounded-2xl border-accent-100 bg-accent-50/50 p-4">
      <div className="mb-3 inline-flex rounded-full bg-accent-100 px-2.5 py-1 text-xs font-semibold text-accent-700">
        {internal ? "예산 등록" : "테스트 결제"}
      </div>
      <h2 className="text-lg font-bold text-gray-900">{orderName}</h2>
      <p className="mt-1 text-2xl font-extrabold sm:text-3xl text-accent-600">{formatKRW(amount)}</p>
      <p className="mt-2 text-xs text-gray-500">
        {internal ? "회사 광고 예산으로 등록합니다. 카드 결제는 일어나지 않습니다." : "데모용 결제입니다. 실제 금액이 청구되지 않습니다."}
      </p>
      <div className={internal ? "mt-5" : "mt-5 grid gap-2 min-[360px]:grid-cols-2"}>
        <form action={confirmPaymentAction}>
          <input type="hidden" name="payment_id" value={paymentId} />
          <SubmitButton className="w-full">{internal ? "예산 등록하기" : "결제 성공"}</SubmitButton>
        </form>
        {!internal && <form action={confirmPaymentAction}>
          <input type="hidden" name="payment_id" value={paymentId} />
          <input type="hidden" name="force_fail" value="1" />
          <SubmitButton variant="outline" className="w-full">
            결제 실패
          </SubmitButton>
        </form>}
      </div>
    </Card>
  );
}
