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

// PG 심사는 별도 DB에서만 실행한다. 일반 운영의 mock 허용과는 독립적이다.
export function pgReview(): boolean {
  return process.env.CELEBRITY_PAYMENT_PROVIDER === "review" || process.env.CELEBRITY_PAYMENT_PROVIDER === "sandbox";
}

// 공개 심사에서만 별도 원장으로 발급부터 결제 완료까지 진행한다.
export function fullReview(): boolean {
  return process.env.CELEBRITY_PAYMENT_PROVIDER === "review" &&
    process.env.CELEBRITY_REVIEW_CHECKOUT === "full" &&
    (process.env.CELEBRITY_VIRTUAL_ACCOUNT_PROVIDER || "mock") === "mock" &&
    (process.env.CELEBRITY_GIFT_CARD_PROVIDER || "mock") === "mock";
}

export function beforeGateway(): boolean {
  return process.env.CELEBRITY_PAYMENT_PROVIDER === "review" && !fullReview();
}

export function databaseName(): string {
  if (process.env.CELEBRITY_PAYMENT_PROVIDER === "review") return "pg-review.sqlite";
  if (pgReview()) return "sandbox.sqlite";
  return process.env.NODE_ENV === "production" ? "app.sqlite" : "preview.sqlite";
}

/** 운영 서버에서 누구나 무료로 결제를 끝내지 못하도록 테스트 결제를 막는다. */
export function mockAllowed(): boolean {
  return pgReview() || process.env.NODE_ENV !== "production" || process.env.CELEBRITY_ALLOW_MOCK_PAYMENT === "1";
}

export function paymentMode(): PaymentMode {
  if (pgReview()) return "mock";
  if (process.env.CELEBRITY_PAYMENT_PROVIDER === "toss") {
    return process.env.CELEBRITY_TOSS_CLIENT_KEY && process.env.CELEBRITY_TOSS_SECRET_KEY ? "toss" : "manual";
  }
  if (process.env.CELEBRITY_PAYMENT_PROVIDER && process.env.CELEBRITY_PAYMENT_PROVIDER !== "mock") return "manual";
  return mockAllowed() ? "mock" : "manual";
}

/** 실제 운영 DB에서는 테스트 충전을 허용하지 않는다. */
export function pointChargePreview(): boolean {
  return pgReview() || (process.env.NODE_ENV === "development" && paymentMode() === "mock");
}

/** 전용 결제는 일반 결제창, 토스 승인, 관리자 수동 입금 확인으로 완료할 수 없다. */
export function hasCheckout(payment: Payment): boolean {
  if (payment.payment_type === "live_product") return false;
  if (payment.payment_type === "point_charge" && payment.metadata_json.charge_method) return false;
  return payment.payment_type !== "service_fee" && payment.payment_type !== "gift_card_purchase";
}
