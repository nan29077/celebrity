// ===========================================================================
// 결제 방식 선택
// ---------------------------------------------------------------------------
//   toss   토스페이먼츠 결제창. CELEBRITY_PAYMENT_PROVIDER=toss와 키 두 개가 모두 있을 때
//   mock   돈이 오가지 않는 테스트 결제. 개발 서버, 또는 운영에서 직접 허용한 때만
//   manual 온라인 결제 없음. 회원이 입금하면 최고관리자가 결제 내역에서 확인한다
// 결제 상태를 바꾸는 규칙은 settle.ts에 있다.
// ===========================================================================

import type { Payment } from "../schema";

export type PaymentMode = "toss" | "mock" | "manual";

/** 운영 서버에서 누구나 무료로 결제를 끝내지 못하도록 테스트 결제를 막는다. */
export function mockAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.CELEBRITY_ALLOW_MOCK_PAYMENT === "1";
}

export function paymentMode(): PaymentMode {
  if (process.env.CELEBRITY_PAYMENT_PROVIDER === "toss") {
    return process.env.CELEBRITY_TOSS_CLIENT_KEY && process.env.CELEBRITY_TOSS_SECRET_KEY ? "toss" : "manual";
  }
  if (process.env.CELEBRITY_PAYMENT_PROVIDER && process.env.CELEBRITY_PAYMENT_PROVIDER !== "mock") return "manual";
  return mockAllowed() ? "mock" : "manual";
}

/** 구매자의 모의 충전은 운영 서버의 테스트 결제 허용 설정과 무관하게 개발 서버에서만 제공한다. */
export function pointChargePreview(): boolean {
  return process.env.NODE_ENV === "development" && paymentMode() === "mock";
}

/** 전용 결제는 일반 결제창, 토스 승인, 관리자 수동 입금 확인으로 완료할 수 없다. */
export function hasCheckout(payment: Payment): boolean {
  if (payment.payment_type === "live_product") return false;
  if (payment.payment_type === "point_charge" && payment.metadata_json.charge_method) return false;
  return payment.payment_type !== "service_fee" && payment.payment_type !== "gift_card_purchase";
}
