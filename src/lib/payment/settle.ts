import { tx } from "../db";
import { audit } from "../services";
import type { Database } from "../schema";
import { applyPaymentEffects, paymentBlocked } from "./effects";

const now = () => new Date().toISOString();

export type SettleResult = "paid" | "blocked" | "skipped";

/** 결제 대기 건을 완료로 바꾸고 효과를 한 번만 적용한다. 막힌 건은 취소하고 blocked를 돌려준다. */
export function settlePayment(
  paymentId: string,
  approval: { actorId: string; provider: string; providerPaymentId: string }
): SettleResult {
  return tx((db) => {
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment || payment.status !== "pending") return "skipped";
    // 승인을 기다리는 사이 다른 사람이 먼저 결제했을 수 있다.
    if (closeBlocked(db, paymentId, approval.actorId)) return "blocked";
    payment.provider = approval.provider;
    payment.provider_payment_id = approval.providerPaymentId;
    payment.status = "paid";
    payment.paid_at = now();
    applyPaymentEffects(db, payment);
    audit(db, {
      actorId: approval.actorId,
      action: "payment_paid",
      targetTable: "payments",
      targetId: payment.id,
      after: { type: payment.payment_type, amount: payment.amount, provider: approval.provider },
    });
    return "paid";
  });
}

export function failPayment(paymentId: string, actorId: string, providerPaymentId: string): void {
  tx((db) => {
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment || payment.status !== "pending") return;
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
