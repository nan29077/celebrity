"use server";

import { redirect } from "next/navigation";
import { tx } from "../db";
import { requireAdmin, requireBuyer } from "../auth";
import { createPayment } from "../services";
import { paymentMode } from "../payment/provider";

const MAX_CHARGE = 100_000_000;

function startCharge(userId: string, fd: FormData, page: string): never {
  // 프리셋 또는 직접 입력
  const preset = Math.floor(Number(fd.get("preset") || 0));
  const custom = Math.floor(Number(fd.get("custom") || 0));
  const amount = preset > 0 ? preset : custom;
  if (!Number.isSafeInteger(amount) || amount < 1000 || amount > MAX_CHARGE) redirect(`${page}?error=amount`);
  const payment = tx((db) => createPayment(db, { userId, paymentType: "point_charge", amount }));
  redirect(`/payment/${payment.id}?next=${page}`);
}

// === 캠페인 운영 예산 충전 -> Mock 결제 =======================
export async function chargePointsAction(fd: FormData): Promise<void> {
  const user = await requireAdmin();
  startCharge(user.id, fd, "/admin/campaigns/budget");
}

// 구매자의 기존 결제창은 실제 입금 확인 또는 토스 결제 전용이다.
export async function chargeBuyerPointsAction(fd: FormData): Promise<void> {
  const user = await requireBuyer();
  if (paymentMode() === "mock") redirect("/buyer/points");
  startCharge(user.id, fd, "/buyer/points");
}
