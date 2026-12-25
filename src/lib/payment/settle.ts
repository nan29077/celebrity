import { tx } from "../db";
import { audit, notify } from "../services";
import type { Database, Payment } from "../schema";
import { PAYMENT_TYPE_LABELS } from "../labels";
import { applyPaymentEffects, paymentBlocked } from "./effects";
import { supportsFixedCheckout } from "./membership";
import { hasCheckout, pgReview, pointChargePreview } from "./provider";

const now = () => new Date().toISOString();

export type SettleResult = "paid" | "blocked" | "skipped";
type Approval = { actorId: string; provider: string; providerPaymentId: string };

function completePayment(db: Database, payment: Payment, approval: Approval): SettleResult {
  if (payment.status !== "pending") return "skipped";
  // 승인을 기다리는 사이 다른 사람이 먼저 결제했을 수 있다.
  if (closeBlocked(db, payment.id, approval.actorId)) return "blocked";
  payment.provider = approval.provider;
  payment.provider_payment_id = approval.providerPaymentId;
  payment.status = "paid";
  payment.paid_at = now();
  applyPaymentEffects(db, payment);
  if (approval.actorId !== payment.user_id) {
    const buyer = db.profiles.some((p) => p.id === payment.user_id && p.role === "buyer");
    notify(db, payment.user_id, `${PAYMENT_TYPE_LABELS[payment.payment_type]} 입금 ${payment.amount.toLocaleString("ko-KR")}원이 확인되었습니다.`, buyer ? "/buyer/points" : "/creator");
  }
  audit(db, {
    actorId: approval.actorId,
    action: "payment_paid",
    targetTable: "payments",
    targetId: payment.id,
    after: { type: payment.payment_type, amount: payment.amount, provider: approval.provider },
  });
  return "paid";
}

/** 일반 결제창에서 전용 충전 건이나 예전 구매자 테스트 결제를 승인하지 않는다. */
export function settlePayment(paymentId: string, approval: Approval): SettleResult {
  return tx((db) => {
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment || !hasCheckout(payment)) return "skipped";
    if (pgReview()) return "skipped";
    if (approval.provider === "mock" && payment.payment_type === "point_charge" &&
        db.profiles.some((p) => p.id === payment.user_id && p.role === "buyer")) return "skipped";
    return completePayment(db, payment, approval);
  });
}

/** 계좌 확인 또는 상품권 차감과 같은 트랜잭션에서만 호출한다. 실패하면 차감도 롤백한다. */
export function settlePointCharge(db: Database, payment: Payment, actorId: string, providerPaymentId: string): void {
  const buyer = db.profiles.find((p) => p.id === actorId);
  if (!pointChargePreview() || payment.user_id !== actorId || payment.payment_type !== "point_charge" ||
      hasCheckout(payment) || buyer?.role !== "buyer" || buyer.status !== "active") {
    throw new Error("포인트 충전 권한이 없습니다.");
  }
  const result = completePayment(db, payment, { actorId, provider: payment.provider, providerPaymentId });
  if (result !== "paid") {
    throw new Error("포인트 충전 승인에 실패했습니다.");
  }
}

/** 멤버십과 가입비의 테스트 입금·상품권 결제. 상품권 차감과 같은 트랜잭션에서만 호출한다. */
export function settleMembership(db: Database, payment: Payment, provider: string, providerPaymentId: string): void {
  if (!pointChargePreview() || !supportsFixedCheckout(payment) ||
      completePayment(db, payment, { actorId: payment.user_id, provider, providerPaymentId }) !== "paid") {
    throw new Error("멤버십 결제 승인에 실패했습니다.");
  }
}

export function failPayment(paymentId: string, actorId: string, providerPaymentId: string): void {
  tx((db) => {
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment || payment.status !== "pending" || !hasCheckout(payment)) return;
    payment.status = "failed";
    payment.provider_payment_id = providerPaymentId;
    audit(db, { actorId, action: "payment_failed", targetTable: "payments", targetId: payment.id });
  });
}

/** 결제하면 안 되는 대기 건을 취소한다. 취소했으면 true */
export function closeBlocked(db: Database, paymentId: string, actorId: string): boolean {
  const payment = db.payments.find((p) => p.id === paymentId && p.status === "pending");
  const reason = payment && paymentBlocked(db, payment);
  if (!payment || !reason) return false;
  payment.status = "cancelled";
  payment.metadata_json = { ...payment.metadata_json, cancel_reason: reason };
  const purchase = db.video_purchases.find((p) => p.payment_id === paymentId && p.status === "pending");
  if (purchase) purchase.status = "cancelled";
  audit(db, { actorId, action: "payment_cancelled", targetTable: "payments", targetId: paymentId, after: { reason } });
  return true;
}
