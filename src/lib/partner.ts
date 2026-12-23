import type { AppSettings } from "./schema";

/** 파트너 멤버십과 추천 수당의 금액. 최고관리자가 정책 설정에서 바꾼다. */
export const DEFAULT_PARTNER_FEE = 3_000_000;
export const DEFAULT_PARTNER_REWARD = 2_000_000;

export const partnerFee = (s: AppSettings) => s.partner_fee ?? DEFAULT_PARTNER_FEE;
export const partnerReward = (s: AppSettings) => s.partner_referral_reward ?? DEFAULT_PARTNER_REWARD;

/** 2000000 -> "200만 원", 2500500 -> "2,500,500원" */
export function wonText(amount: number): string {
  return amount >= 10_000 && amount % 10_000 === 0 ? `${(amount / 10_000).toLocaleString("ko-KR")}만 원` : `${amount.toLocaleString("ko-KR")}원`;
}
