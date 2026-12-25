import { createHash, timingSafeEqual } from "crypto";
import { fullReview } from "./provider";

// ===========================================================================
// 계좌이체(고정식 가상계좌) 프로바이더 추상화
// ---------------------------------------------------------------------------
// 이용약관 제9조: 회원별 고정식 가상계좌를 발급하고 주문-입금 내역을 매칭한다.
// 지금은 MockVirtualAccountProvider 로 동작하며, PG 계약 후
//   1) 아래 인터페이스를 구현하는 클래스(TossVirtualAccountProvider 등) 추가
//   2) getVirtualAccountProvider() 의 switch 에 등록
//   3) PG 입금 통보 URL 을 /api/webhooks/service-payment/deposit 로 설정
// 만 하면 된다. 비즈니스 로직(src/lib/service-payment/core.ts)은 이 인터페이스에만 의존한다.
// ===========================================================================

export interface IssueAccountInput {
  userId: string;
  holderName: string; // 예금주 표기 (회사명)
  bankName: string;
  customerName: string; // 입금자 식별용 회원명
}

export interface IssuedAccount {
  bankName: string;
  accountNo: string;
  accountHolder: string;
  providerRef: string | null;
}

export interface DepositRequestInput {
  orderNo: string;
  amount: number;
  accountNo: string;
  dueDate: string; // ISO
  customerName: string;
}

/** PG 입금 통보를 공통 형태로 정규화한 값 */
export interface DepositNotification {
  orderNo: string | null;
  accountNo: string | null;
  amount: number;
  depositorName: string | null;
  providerTxId: string | null;
  depositedAt: string;
}

export interface VirtualAccountProvider {
  readonly name: string;
  /** 회원 고정식 가상계좌 발급 */
  issueFixedAccount(input: IssueAccountInput): Promise<IssuedAccount>;
  /** 주문별 입금 요청 등록 (금액·기한). 지원하지 않는 PG는 no-op */
  registerDepositRequest(input: DepositRequestInput): Promise<{ providerTxId: string | null }>;
  /** 입금 요청 취소 */
  cancelDepositRequest(input: { orderNo: string; providerTxId: string | null }): Promise<void>;
  /** 웹훅 요청 검증 + 페이로드 정규화. 검증 실패 시 null */
  parseWebhook(headers: Headers, rawBody: string): DepositNotification | null;
}

// --- Mock 구현 ---------------------------------------------------------------
class MockVirtualAccountProvider implements VirtualAccountProvider {
  readonly name = "mock";

  async issueFixedAccount(input: IssueAccountInput): Promise<IssuedAccount> {
    // 회원 ID 기반 결정적 계좌번호 (재발급해도 동일)
    const digits = createHash("sha256")
      .update(`va:${input.userId}`)
      .digest()
      .reduce((acc, b) => acc + String(b % 10), "")
      .slice(0, 12);
    return {
      bankName: input.bankName,
      accountNo: `${digits.slice(0, 3)}-${fullReview() ? "******" : digits.slice(3, 9)}-${digits.slice(9, 12)}${digits.slice(0, 2)}`,
      accountHolder: input.holderName,
      providerRef: `mock_va_${input.userId}`,
    };
  }

  async registerDepositRequest(input: DepositRequestInput): Promise<{ providerTxId: string | null }> {
    return { providerTxId: `mock_dep_${input.orderNo}` };
  }

  async cancelDepositRequest(): Promise<void> {
    // no-op
  }

  parseWebhook(headers: Headers, rawBody: string): DepositNotification | null {
    // Mock: 공유 시크릿 헤더 검증. 시크릿 미설정 시 웹훅 비활성.
    const secret = process.env.CELEBRITY_SERVICE_PAYMENT_WEBHOOK_SECRET;
    const got = headers.get("x-webhook-secret") ?? "";
    if (!secret) return null;
    const a = Buffer.from(secret);
    const b = Buffer.from(got);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    try {
      const body = JSON.parse(rawBody) as Record<string, unknown>;
      const amount = Math.floor(Number(body.amount));
      if (!Number.isFinite(amount) || amount <= 0) return null;
      return {
        orderNo: body.order_no ? String(body.order_no) : null,
        accountNo: body.account_no ? String(body.account_no) : null,
        amount,
        depositorName: body.depositor_name ? String(body.depositor_name) : null,
        providerTxId: body.tx_id ? String(body.tx_id) : null,
        depositedAt: body.deposited_at ? String(body.deposited_at) : new Date().toISOString(),
      };
    } catch {
      return null;
    }
  }
}

// --- 실 PG 자리 (TODO) -------------------------------------------------------
// class TossVirtualAccountProvider implements VirtualAccountProvider { ... }

export function getVirtualAccountProvider(): VirtualAccountProvider {
  const provider = process.env.CELEBRITY_VIRTUAL_ACCOUNT_PROVIDER || "mock";
  switch (provider) {
    case "mock":
    default:
      return new MockVirtualAccountProvider();
    // case "toss": return new TossVirtualAccountProvider();  // TODO
  }
}
