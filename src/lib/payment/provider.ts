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
  return mockAllowed() ? "mock" : "manual";
}

/** 이용대금과 상품권 결제는 전용 화면에서 처리한다. 나머지만 결제 화면과 입금 확인으로 끝낼 수 있다. */
export function hasCheckout(payment: Payment): boolean {
  return payment.payment_type !== "service_fee" && payment.payment_type !== "gift_card_purchase";
}
