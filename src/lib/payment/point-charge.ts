import type { Database, Payment } from "../schema";
import { GIFT_CARD_BRANDS } from "../service-payment/catalog";
import { getServicePaymentSettings } from "../service-payment/core";
import { beforeGateway, pointChargePreview } from "./provider";

export type PendingCharge = {
  id: string;
  amount: number;
  bank: string;
  account: string;
  holder: string;
  dueDate: string;
};

export function isPendingBankCharge(payment: Payment, userId: string): boolean {
  return payment.user_id === userId && payment.payment_type === "point_charge" &&
    payment.status === "pending" && payment.provider === "mock_virtual_account" &&
    payment.metadata_json.charge_method === "bank";
}

/** 계좌 발급 당시 정보만 표시한다. 설정 변경이 기존 입금 요청을 바꾸지 않는다. */
export function pendingChargeDetails(payment: Payment): PendingCharge | null {
  const { bank, account, holder, due_date: dueDate } = payment.metadata_json;
  if (typeof bank !== "string" || typeof account !== "string" || typeof holder !== "string" ||
      typeof dueDate !== "string" || !(Date.parse(dueDate) > Date.now())) return null;
  return { id: payment.id, amount: payment.amount, bank, account, holder, dueDate };
}

export function getPointChargeOptions(db: Database, userId: string) {
  const enabled = pointChargePreview() && db.profiles.some((p) =>
    p.id === userId && p.role === "buyer" && p.status === "active"
  );
  const settings = getServicePaymentSettings(db);
  // 실제 PG가 지정된 상태에서 공급자의 기본 mock 구현으로 대체하지 않는다.
  const bankEnabled = enabled && settings.bank_transfer_enabled &&
    (process.env.CELEBRITY_VIRTUAL_ACCOUNT_PROVIDER || "mock") === "mock";
  const giftEnabled = enabled && settings.gift_card_enabled &&
    (process.env.CELEBRITY_GIFT_CARD_PROVIDER || "mock") === "mock";
  const brands = giftEnabled ? GIFT_CARD_BRANDS.filter((b) => settings.gift_card_brands.includes(b.key)) : [];
  let pending: PendingCharge | null = null;
  if (enabled && !beforeGateway()) {
    for (const payment of db.payments) {
      if (!isPendingBankCharge(payment, userId)) continue;
      pending = pendingChargeDetails(payment);
      if (pending) break;
    }
  }
  return { enabled, bankEnabled, brands, pending };
}
