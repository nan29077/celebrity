"use server";

import { revalidatePath } from "next/cache";
import { getDb, tx } from "../db";
import { getCurrentUser, requireAdmin } from "../auth";
import { hasCheckout, paymentMode } from "../payment/provider";
import { failPayment, settlePayment } from "../payment/settle";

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
  if (mode !== "mock" && user.role !== "admin") return;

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
  const id = String(formData.get("payment_id") || "");
  const payment = getDb().payments.find((p) => p.id === id);
  if (!payment || !hasCheckout(payment)) return;
  settlePayment(id, { actorId: admin.id, provider: "manual", providerPaymentId: `manual_${id}` });
  revalidatePath("/", "layout");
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
