import type { Database, GiftCard, Payment } from "../schema";
import { GIFT_CARD_BRANDS, giftCardBrandLabel } from "../service-payment/catalog";
import { addGiftCardTx, getServicePaymentSettings, isGiftCardUsable } from "../service-payment/core";
import { pointChargePreview } from "./provider";

// 크리에이터의 멤버십·가입비를 테스트 가상계좌와 상품권으로 결제할 때 쓰는 규칙.
// 구매자 충전과 같이 개발 서버의 테스트 결제에서만 열린다. 운영은 회사 계좌 입금이나 토스를 쓴다.

export type MembershipDeposit = { orderNo: string; txId: string | null; bank: string; account: string; holder: string; dueDate: string };
export type GiftUsage = { cardId: string; amount: number };

export const isMembership = (payment: Payment) => payment.payment_type === "partner_fee" || payment.payment_type === "signup_fee";

export function getMembershipOptions(db: Database, payment: Payment) {
  const owner = db.profiles.find((p) => p.id === payment.user_id);
  const enabled = pointChargePreview() && isMembership(payment) && payment.status === "pending" && owner?.role === "creator";
  const settings = getServicePaymentSettings(db);
  const mock = (name: string) => (process.env[name] || "mock") === "mock";
  return {
    bankEnabled: enabled && settings.bank_transfer_enabled && mock("CELEBRITY_VIRTUAL_ACCOUNT_PROVIDER"),
    brands: enabled && settings.gift_card_enabled && mock("CELEBRITY_GIFT_CARD_PROVIDER")
      ? GIFT_CARD_BRANDS.filter((b) => settings.gift_card_brands.includes(b.key)) : [],
  };
}

/** 발급된 입금 계좌. 기한이 지나면 없는 것으로 본다. */
export function membershipDeposit(payment: Payment): MembershipDeposit | null {
  const deposit = payment.metadata_json.deposit as MembershipDeposit | undefined;
  return deposit && Date.parse(deposit.dueDate) > Date.now() ? deposit : null;
}

/** 이 회원이 결제에 쓸 수 있는 상품권인지. 다른 회원의 상품권과 사용을 끈 종류는 쓸 수 없다. */
export function usableGift(db: Database, card: GiftCard | undefined, userId: string): card is GiftCard {
  return !!card && card.provider === "mock" && (card.owner_id === null || card.owner_id === userId) &&
    getServicePaymentSettings(db).gift_card_brands.includes(card.brand) && isGiftCardUsable(card);
}

/** 상품권에서 결제 금액을 차감하고 결제에 사용 기록을 남긴다. */
export function spendGifts(db: Database, payment: Payment, plan: GiftUsage[], txId: string): void {
  const now = new Date().toISOString();
  for (const { cardId, amount } of plan) {
    const card = db.gift_cards.find((c) => c.id === cardId)!;
    const entry = { gift_card_id: card.id, user_id: payment.user_id, order_id: null };
    if (!card.owner_id) {
      card.owner_id = payment.user_id;
      card.registered_at = now;
      addGiftCardTx(db, { ...entry, type: "register", amount: card.balance, balance_after: card.balance, provider_tx_id: null });
    }
    card.balance -= amount;
    card.status = card.balance ? "active" : "used";
    card.updated_at = now;
    addGiftCardTx(db, { ...entry, type: "use", amount: -amount, balance_after: card.balance, provider_tx_id: txId });
  }
  payment.metadata_json.gift_usages = plan;
}

/** 환불하면 상품권 잔액을 되돌린다. 결제하면서 산 상품권은 구매까지 취소한다. */
export function restoreGifts(db: Database, payment: Payment): void {
  for (const { cardId, amount } of (payment.metadata_json.gift_usages as GiftUsage[] | undefined) ?? []) {
    const card = db.gift_cards.find((c) => c.id === cardId);
    if (!card || card.balance + amount > card.face_value) throw new Error("상품권 환불 금액을 확인해 주세요.");
    const entry = { gift_card_id: card.id, user_id: payment.user_id, order_id: null, provider_tx_id: payment.provider_payment_id };
    card.balance += amount;
    card.updated_at = new Date().toISOString();
    addGiftCardTx(db, { ...entry, type: "refund", amount, balance_after: card.balance });
    if (card.purchase_payment_id === payment.id) {
      addGiftCardTx(db, { ...entry, type: "void", amount: -card.balance, balance_after: 0 });
      card.balance = 0;
      card.status = "void";
    } else if (card.status === "used") {
      card.status = card.expires_at && Date.parse(card.expires_at) <= Date.now() ? "expired" : "active";
    }
  }
}

export const giftView = (card: GiftCard) => ({ id: card.id, label: giftCardBrandLabel(card.brand), pin: card.pin_masked, balance: card.balance });
export type GiftView = ReturnType<typeof giftView>;
