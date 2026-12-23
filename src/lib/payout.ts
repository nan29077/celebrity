import type { AppSettings, PayoutRequest } from "./schema";

/** 한 번에 신청할 수 있는 가장 적은 금액 */
export const minPayout = (s: AppSettings) => s.min_payout_amount ?? 10_000;

/** 사업소득 원천징수. 소득세 3%와 그 10%인 지방소득세를 각각 10원 단위로 내림한다. */
export function withholding(amount: number): { tax: number; net: number } {
  const income = Math.floor((amount * 3) / 1000) * 10;
  const local = Math.floor(income / 100) * 10;
  return { tax: income + local, net: amount - income - local };
}

/** 공제액을 저장하지 않던 예전 신청은, 아직 지급하지 않았다면 지금 기준으로 계산한다. */
export function payoutTax(p: PayoutRequest): { tax: number; net: number } | null {
  if (p.tax_amount !== undefined) return { tax: p.tax_amount, net: p.amount - p.tax_amount };
  return p.status === "requested" || p.status === "approved" ? withholding(p.amount) : null;
}
