"use server";

import { revalidatePath } from "next/cache";
import { getDb, tx } from "../db";
import { getCurrentUser, requireAdmin } from "../auth";
import { hasCheckout, paymentMode, pgReview } from "../payment/provider";
import { applyRefund, refundBlocked } from "../payment/refund";
import { failPayment, settlePayment } from "../payment/settle";
import { cancelToss } from "../payment/toss";
import { refundMarketPurchase } from "../market-purchase";
import type { ActionState } from "@/components/form";

/**
 * 돈이 오가지 않는 결제. 테스트 결제를 허용한 서버이거나,
 * 최고관리자가 자신의 광고 예산을 등록할 때만 처리한다.
 */
export async function confirmPaymentAction(formData: FormData): Promise<void> {
  const paymentId = String(formData.get("payment_id") || "");
  const user = await getCurrentUser();
  if (!user) return;
  const payment = getDb().payments.find((p) => p.id === paymentId);
  if (payment?.user_id !== user.id || payment.status !== "pending" || !hasCheckout(payment)) return;
  const mode = paymentMode();
  if (pgReview() || (mode !== "mock" && user.role !== "admin")) return;

  if (formData.get("force_fail") === "1") failPayment(paymentId, user.id, `mock_fail_${paymentId}`);
  else {
    const provider = mode === "mock" ? "mock" : "manual";
    settlePayment(paymentId, { actorId: user.id, provider, providerPaymentId: `${provider}_${paymentId}` });
  }
  revalidatePath("/", "layout");
}

/** 최고관리자: 계좌로 받은 돈을 확인하고 결제를 완료한다. */
export async function approveDepositAction(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  if (pgReview()) return;
  const id = String(formData.get("payment_id") || "");
  const payment = getDb().payments.find((p) => p.id === id);
  if (!payment || !hasCheckout(payment)) return;
  settlePayment(id, { actorId: admin.id, provider: "manual", providerPaymentId: `manual_${id}` });
  revalidatePath("/", "layout");
}

/** 최고관리자: 결제 완료 건이나 마켓 구매를 환불한다. 토스 결제는 먼저 결제사에서 취소한다. */
export async function refundAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(formData.get("target_id") || "");
  const reason = String(formData.get("reason") || "").trim().slice(0, 200);
  if (!reason) return { ok: false, message: "환불 사유를 입력하세요." };
  if (formData.get("kind") === "market") {
    const error = tx((db) => refundMarketPurchase(db, admin.id, id, reason));
    revalidatePath("/", "layout");
    return error ? { ok: false, message: error } : { ok: true, message: "환불했습니다." };
  }
  const before = getDb();
  const payment = before.payments.find((p) => p.id === id);
  const blocked = payment ? refundBlocked(before, payment) : "결제 내역을 찾을 수 없습니다.";
  if (!payment || blocked) return { ok: false, message: blocked ?? "환불할 수 없습니다." };
  const toss = payment.provider === "toss" && !!payment.provider_payment_id;
  if (toss && !(await cancelToss(payment.provider_payment_id!, reason))) {
    return { ok: false, message: "결제사에서 취소하지 못했습니다. 토스페이먼츠 상점관리자에서 확인해 주세요." };
  }
  const error = tx((db) => {
    const current = db.payments.find((p) => p.id === id);
    if (!current) return "결제 내역을 찾을 수 없습니다.";
    // 결제사에서 이미 돈을 돌려줬다면 그사이 잔액이 바뀌었어도 기록을 맞춘다.
    const reasonBlocked = toss ? null : refundBlocked(db, current);
    if (!reasonBlocked) applyRefund(db, current, admin.id, reason);
    return reasonBlocked;
  });
  revalidatePath("/", "layout");
  return error ? { ok: false, message: error } : { ok: true, message: "환불했습니다." };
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
