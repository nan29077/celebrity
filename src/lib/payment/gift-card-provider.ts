import { randomBytes } from "crypto";

// ===========================================================================
// 상품권 프로바이더 추상화
// ---------------------------------------------------------------------------
// 상품권 발행(구매)·조회·사용·사용취소를 담당한다. 지금은 Mock 으로 동작하며
// 내부 DB(gift_cards)에 발행된 상품권만 사용할 수 있다.
// 상품권 발행사/중개사 API 계약 후 아래 인터페이스 구현체를 추가하고
// getGiftCardProvider() 에 등록하면 외부 발행 상품권 PIN 도 사용할 수 있다.
// ===========================================================================

export interface IssueGiftCardInput {
  brand: string;
  amount: number;
  buyerId: string | null;
}

export interface IssuedGiftCard {
  pin: string; // 정규화된 16자리 PIN (원본은 이 응답에서만 노출)
  providerRef: string | null;
  expiresAt: string | null;
}

export interface GiftCardInquiry {
  found: boolean;
  brand?: string;
  faceValue?: number;
  balance?: number;
  providerRef?: string | null;
  expiresAt?: string | null;
}

export interface GiftCardProvider {
  readonly name: string;
  /** 상품권 발행 (구매 결제 완료 후 호출) */
  issue(input: IssueGiftCardInput): Promise<IssuedGiftCard>;
  /** 내부 DB 에 없는 PIN 을 발행사에 조회 (외부 발행 상품권) */
  inquire(input: { pin: string }): Promise<GiftCardInquiry>;
  /** 사용(차감) */
  redeem(input: { providerRef: string | null; amount: number; orderNo: string }): Promise<{ success: boolean; providerTxId: string | null; message?: string }>;
  /** 사용 취소 (환불) */
  cancelRedeem(input: { providerTxId: string | null; amount: number }): Promise<void>;
}

const PIN_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 혼동 문자 제외

function genPin(): string {
  const bytes = randomBytes(16);
  let out = "";
  for (let i = 0; i < 16; i++) out += PIN_ALPHABET[bytes[i] % PIN_ALPHABET.length];
  return out;
}

// --- Mock 구현 ---------------------------------------------------------------
class MockGiftCardProvider implements GiftCardProvider {
  readonly name = "mock";

  async issue(): Promise<IssuedGiftCard> {
    const expires = new Date();
    expires.setFullYear(expires.getFullYear() + 5); // 상품권 유효기간 5년
    return { pin: genPin(), providerRef: null, expiresAt: expires.toISOString() };
  }

  async inquire(): Promise<GiftCardInquiry> {
    // Mock 은 외부 발행 상품권을 지원하지 않는다.
    return { found: false };
  }

  async redeem(input: { orderNo: string; amount: number }): Promise<{ success: boolean; providerTxId: string | null }> {
    return { success: true, providerTxId: `mock_gc_${input.orderNo}_${randomBytes(3).toString("hex")}` };
  }

  async cancelRedeem(): Promise<void> {
    // no-op
  }
}

// --- 실 연동 자리 (TODO) -----------------------------------------------------
// class CulturelandGiftCardProvider implements GiftCardProvider { ... }

export function getGiftCardProvider(): GiftCardProvider {
  const provider = process.env.CELEBRITY_GIFT_CARD_PROVIDER || "mock";
  switch (provider) {
    case "mock":
    default:
      return new MockGiftCardProvider();
  }
}
