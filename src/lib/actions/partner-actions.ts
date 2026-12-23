"use server";

import { redirect } from "next/navigation";
import { tx } from "../db";
import { requireRole } from "../auth";
import { BRAND_NAME } from "../brand";
import { partnerFee } from "../partner";
import { reusePayment } from "../services";

/**
 * 파트너 요금제 결제 시작.
 * 크리에이터 로그인 필수. 결제 레코드 생성 후 /payment/[id] 로 이동.
 */
export async function startPartnerPaymentAction(): Promise<void> {
  const user = await requireRole("creator");

  // 이미 파트너인 경우 대시보드로 이동
  if (user.is_partner) {
    redirect("/creator");
  }

  let pid = "";
  tx((db) => {
    const payment = reusePayment(db, {
      userId: user.id,
      paymentType: "partner_fee",
      amount: partnerFee(db.settings),
      metadata: { product_name: `${BRAND_NAME} 파트너 멤버십` },
    });
    pid = payment.id;
  });

  redirect(`/payment/${pid}?next=/creator`);
}
