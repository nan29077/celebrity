import type { Database } from "./schema";

// ===========================================================================
// 장부 대조. 모든 지갑의 잔액이 거래 내역의 합과 같은지 읽기만 하고 확인한다.
// 회귀 테스트와 npm run check:ledger가 함께 쓴다.
// ===========================================================================

const sum = (rows: { amount: number }[]) => rows.reduce((total, row) => total + row.amount, 0);

/** 맞지 않는 지갑의 설명. 모두 맞으면 빈 목록 */
export function ledgerIssues(db: Database): string[] {
  const issues: string[] = [];
  const check = (label: string, userId: string, balance: number, expected: number) => {
    if (balance === expected) return;
    const email = db.profiles.find((p) => p.id === userId)?.email ?? userId;
    issues.push(`${email} ${label}: 잔액 ${balance.toLocaleString("ko-KR")}, 내역 합계 ${expected.toLocaleString("ko-KR")}`);
  };
  for (const w of db.buyer_wallets ?? []) {
    check("구매자 포인트", w.buyer_id, w.point_balance, sum((db.buyer_point_transactions ?? []).filter((t) => t.buyer_id === w.buyer_id)));
  }
  for (const w of db.point_wallets) {
    check("광고 예산", w.advertiser_id, w.point_balance, sum(db.point_transactions.filter((t) => t.advertiser_id === w.advertiser_id)));
  }
  for (const w of db.wallets) {
    const txs = db.wallet_transactions.filter((t) => t.user_id === w.user_id && t.status !== "cancelled");
    const paid = sum(txs.filter((t) => t.type === "payout" && t.status === "paid"));
    check("지급 대기", w.user_id, w.pending_balance, sum(txs.filter((t) => t.status === "pending")));
    // 출금은 신청할 때 지급 가능 금액에서 빠진다.
    check("지급 가능", w.user_id, w.available_balance, sum(txs.filter((t) => t.status !== "pending")));
    check("지급 완료", w.user_id, w.paid_balance, paid ? -paid : 0);
  }
  for (const card of db.gift_cards ?? []) {
    const used = sum((db.gift_card_transactions ?? []).filter((t) => t.gift_card_id === card.id && ["use", "refund", "void"].includes(t.type)));
    check("상품권", card.owner_id ?? card.id, card.balance, card.face_value + used);
  }
  return issues;
}
