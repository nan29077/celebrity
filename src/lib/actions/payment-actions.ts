"use server";

import { revalidatePath } from "next/cache";
import { getDb, tx } from "../db";
import { getCurrentUser } from "../auth";
import { getPaymentProvider } from "../payment/provider";
import { applyPaymentEffects, paymentBlocked } from "../payment/effects";
import { audit } from "../services";
import type { Database } from "../schema";

const now = () => new Date().toISOString();

/**
 * Mock 결제 승인/실패 처리 (요구사항 13).
 * 결제 성공 시 payments.status=paid 로 바꾸고 비즈니스 효과를 적용한다.
 * 동일 결제 중복 처리 방지를 위해 pending 상태에서만 동작한다.
 */
export async function confirmPaymentAction(formData: FormData): Promise<void> {
  const paymentId = String(formData.get("payment_id") || "");
  const forceFail = formData.get("force_fail") === "1";

  const user = await getCurrentUser();
  if (!user) return;

  const db0 = getDb();
  const payment0 = db0.payments.find((p) => p.id === paymentId);
  if (!payment0) return;
  // 본인 결제만 처리 (관리자 제외)
  if (payment0.user_id !== user.id && user.role !== "admin") return;
  if (payment0.status !== "pending") return;

  if (paymentBlocked(db0, payment0)) {
    tx((db) => closeBlocked(db, paymentId, user.id));
    revalidatePath("/payment/" + paymentId);
    return;
  }

  // 프로바이더 승인 시도 (Mock)
  const provider = getPaymentProvider();
  const result = await provider.confirm(
    { paymentId, amount: payment0.amount, orderName: payment0.payment_type },
    { forceFail }
  );

  tx((db) => {
    const payment = db.payments.find((p) => p.id === paymentId);
    if (!payment || payment.status !== "pending") return; // 멱등성 보장
    // 승인을 기다리는 사이 다른 사람이 먼저 결제했을 수 있다.
    if (result.success && closeBlocked(db, paymentId, user.id)) return;

    payment.provider_payment_id = result.providerPaymentId;
    if (!result.success) {
      payment.status = "failed";
      audit(db, {
        actorId: user.id,
        action: "payment_failed",
        targetTable: "payments",
        targetId: payment.id,
      });
      return;
    }

    payment.status = "paid";
    payment.paid_at = now();
    // 결제 성공 효과 (회원활성/포인트충전/영상sold/의뢰open/구독)
    applyPaymentEffects(db, payment);
    audit(db, {
      actorId: user.id,
      action: "payment_paid",
      targetTable: "payments",
      targetId: payment.id,
      after: { type: payment.payment_type, amount: payment.amount },
    });
  });

  revalidatePath("/", "layout");
}

function closeBlocked(db: Database, paymentId: string, actorId: string): boolean {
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

/** 실패한 결제를 다시 결제 대기로 되돌린다. */
export async function retryPaymentAction(formData: FormData): Promise<void> {
  const user = await getCurrentUser();
  if (!user) return;
  const id = String(formData.get("payment_id") || "");
  tx((db) => {
    const payment = db.payments.find((p) => p.id === id && p.user_id === user.id && p.status === "failed");
    if (payment) payment.status = "pending";
  });
  revalidatePath("/payment/" + id);
}
