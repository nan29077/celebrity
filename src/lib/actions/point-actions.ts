"use server";

import { redirect } from "next/navigation";
import { tx } from "../db";
import { requireAdmin } from "../auth";
import { createPayment } from "../services";

// === 캠페인 운영 예산 충전 -> Mock 결제 =======================
export async function chargePointsAction(fd: FormData): Promise<void> {
  const user = requireAdmin();
  // 프리셋 또는 직접 입력
  const preset = Math.floor(Number(fd.get("preset") || 0));
  const custom = Math.floor(Number(fd.get("custom") || 0));
  const amount = preset > 0 ? preset : custom;
  if (!Number.isSafeInteger(amount) || amount < 1000) {
    redirect("/admin/campaigns/budget?error=amount");
  }

  let pid = "";
  tx((db) => {
    const payment = createPayment(db, {
      userId: user.id,
      paymentType: "point_charge",
      amount,
    });
    pid = payment.id;
  });
  redirect(`/payment/${pid}?next=/admin/campaigns/budget`);
}
