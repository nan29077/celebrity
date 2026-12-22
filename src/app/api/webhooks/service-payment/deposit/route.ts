import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { tx } from "@/lib/db";
import { audit } from "@/lib/services";
import { getVirtualAccountProvider } from "@/lib/payment/virtual-account-provider";
import { ensureServicePaymentCollections, markOrderDeposited } from "@/lib/service-payment/core";

// ===========================================================================
// 가상계좌 입금 통보 웹훅
// PG 관리자 콘솔의 입금 통보 URL 을 이 경로로 설정한다.
// 검증/파싱은 프로바이더(parseWebhook)가 담당 → PG 교체 시 이 파일은 그대로 둔다.
//
// Mock 테스트:
//   curl -X POST http://localhost:3070/api/webhooks/service-payment/deposit \
//     -H "x-webhook-secret: $CELEBRITY_SERVICE_PAYMENT_WEBHOOK_SECRET" -H "content-type: application/json" \
//     -d '{"order_no":"SP2610080000001","amount":15000,"depositor_name":"홍길동","tx_id":"T1"}'
// ===========================================================================

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text();
  const provider = getVirtualAccountProvider();
  const n = provider.parseWebhook(req.headers, raw);
  if (!n) return NextResponse.json({ ok: false, error: "invalid_signature_or_payload" }, { status: 401 });

  const result = tx((db) => {
    ensureServicePaymentCollections(db);
    // PG가 같은 입금을 다시 알리면 같은 금액의 다음 주문이 결제되지 않도록 한 번만 반영한다.
    const done = n.providerTxId && db.service_orders.find((o) => o.status === "paid" && o.provider_tx_id === n.providerTxId);
    if (done) return { ok: true, matched: true, order_no: done.order_no, message: "이미 처리한 입금입니다." };

    // 1순위: 주문번호 매칭 / 2순위: 회원 고정 가상계좌 + 금액 일치하는 가장 오래된 입금대기 주문
    let order = n.orderNo ? db.service_orders.find((o) => o.order_no === n.orderNo) : undefined;
    if (!order && n.accountNo) {
      order = db.service_orders
        .filter((o) => o.status === "awaiting_deposit" && o.virtual_account?.account_no === n.accountNo && o.total_amount === n.amount)
        .sort((a, b) => (a.created_at < b.created_at ? -1 : 1))[0];
    }
    if (!order) {
      audit(db, { actorId: null, action: "service_deposit_unmatched", after: n });
      return { ok: false, matched: false, message: "no_matching_order" };
    }
    const r = markOrderDeposited(db, order, {
      amount: n.amount,
      depositorName: n.depositorName,
      providerTxId: n.providerTxId,
      actorId: null,
    });
    audit(db, { actorId: null, action: "service_deposit_webhook", targetTable: "service_orders", targetId: order.id, after: { ...n, result: r.message } });
    return { ok: r.ok, matched: true, order_no: order.order_no, message: r.message };
  });

  revalidatePath("/creator/service-payment");
  revalidatePath("/admin/service-payments");
  // PG 재전송 방지를 위해 매칭 실패도 200 으로 응답하고 감사 로그로 추적한다.
  return NextResponse.json(result, { status: 200 });
}
