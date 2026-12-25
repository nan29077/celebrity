import { genId } from "../crypto";
import { tx } from "../db";
import { beforeGateway } from "./provider";

export type CheckoutDraft = {
  id: string;
  title: string;
  amount: number;
  method: "가상계좌" | "상품권";
  detail?: string;
};

// 결제사로 전달하기 직전의 주문 요약만 저장한다. PIN, 영수증 번호, 배송지는 보관하지 않는다.
export function prepareCheckout(userId: string, key: string, input: Omit<CheckoutDraft, "id">) {
  if (!beforeGateway() || !Number.isSafeInteger(input.amount) || input.amount <= 0) throw new Error("결제 금액을 확인해 주세요.");
  const gateway = tx(db => {
    const now = Date.now();
    const drafts = (db.checkout_drafts ?? []).filter(d => now - d.createdAt < 86400000);
    const previous = drafts.find(d => d.userId === userId && d.key === key);
    const draft = { ...input, id: previous?.id ?? genId() };
    db.checkout_drafts = drafts.filter(d => d !== previous);
    db.checkout_drafts.push({ ...draft, key, userId, createdAt: now });
    return draft;
  });
  return { ok: true as const, gateway, message: "결제 정보를 확인해 주세요." };
}
