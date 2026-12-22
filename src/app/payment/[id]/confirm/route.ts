import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, tx } from "@/lib/db";
import { isLink } from "@/lib/input";
import { hasCheckout, paymentMode } from "@/lib/payment/provider";
import { closeBlocked, settlePayment } from "@/lib/payment/settle";
import { approveToss, cancelToss } from "@/lib/payment/toss";

/** 토스페이먼츠 결제창이 성공한 뒤 돌아오는 주소. 저장해 둔 금액과 같을 때만 승인한다. */
export async function GET(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const query = req.nextUrl.searchParams;
  const next = query.get("next") ?? "/";
  // 프록시 뒤에서도 맞는 주소로 가도록 상대 경로로 돌려보낸다.
  const back = (error?: string) => {
    const search = new URLSearchParams({ next: isLink(next) && next.startsWith("/") ? next : "/", ...(error && { error }) });
    return new NextResponse(null, { status: 303, headers: { Location: `/payment/${encodeURIComponent(id)}?${search}` } });
  };

  const user = await getCurrentUser();
  if (!user) return new NextResponse(null, { status: 303, headers: { Location: "/login" } });
  const payment = getDb().payments.find((p) => p.id === id && p.user_id === user.id);
  if (!payment || payment.status !== "pending" || !hasCheckout(payment)) return back();
  if (paymentMode() !== "toss") return back("온라인 결제를 사용할 수 없습니다.");

  const paymentKey = query.get("paymentKey") ?? "";
  if (!paymentKey || query.get("orderId") !== id || Number(query.get("amount")) !== payment.amount) {
    return back("결제 금액이나 주문 정보가 맞지 않아 승인하지 않았습니다.");
  }
  // 승인 전에 막으면 카드 결제가 일어나지 않는다.
  if (tx((db) => closeBlocked(db, id, user.id))) return back();

  const result = await approveToss({ paymentKey, orderId: id, amount: payment.amount });
  if (!result.ok) return back(result.message);
  const settled = settlePayment(id, { actorId: user.id, provider: "toss", providerPaymentId: result.paymentKey });
  // 승인하는 사이 다른 방법으로 끝난 결제면 방금 받은 돈을 돌려준다. 같은 승인이 겹친 것은 그대로 둔다.
  const settledKey = getDb().payments.find((p) => p.id === id)?.provider_payment_id;
  if (settled === "blocked" || (settled === "skipped" && settledKey !== result.paymentKey)) {
    const cancelled = await cancelToss(result.paymentKey, "이미 판매되었거나 처리된 결제");
    if (!cancelled) return back("이미 처리된 결제입니다. 카드 승인을 취소하지 못했으니 고객센터에 문의해 주세요.");
  }
  return back();
}
