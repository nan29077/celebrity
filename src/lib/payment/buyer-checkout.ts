import { genId } from "../crypto";
import { tx } from "../db";
import type { Database, GiftCard, Payment, Profile } from "../schema";
import { maskPin } from "../service-payment/catalog";
import {
  addGiftCardTx, ensureServicePaymentCollections, findGiftCardByPin, getServicePaymentSettings, hashPin, isGiftCardUsable,
} from "../service-payment/core";
import { audit, createPayment } from "../services";
import { getGiftCardProvider, type IssuedGiftCard } from "./gift-card-provider";
import { getPointChargeOptions } from "./point-charge";
import { getVirtualAccountProvider } from "./virtual-account-provider";

// 구매자 충전과 라이브 주문에서 같은 모의 발급·사용 절차를 거친다.
// 비동기 공급자 호출은 쓰기 잠금 밖에서, 잔액과 주문 반영은 동일한 tx 안에서 한다.
export async function requestBuyerDeposit(db: Database, user: Profile, amount: number) {
  const provider = getVirtualAccountProvider();
  if (provider.name !== "mock" || !getPointChargeOptions(db, user.id).bankEnabled) return null;
  const settings = getServicePaymentSettings(db);
  const dueDate = new Date(Date.now() + settings.deposit_deadline_hours * 3_600_000).toISOString();
  const issued = await provider.issueFixedAccount({
    userId: user.id, customerName: user.name, bankName: settings.virtual_account_bank, holderName: settings.account_holder,
  });
  const orderNo = genId();
  const { providerTxId } = await provider.registerDepositRequest({
    orderNo, accountNo: issued.accountNo, amount, dueDate, customerName: user.name,
  });
  if (!providerTxId) return null;
  return {
    providerTxId,
    metadata: {
      charge_method: "bank", order_no: orderNo, bank: issued.bankName, account: issued.accountNo,
      holder: issued.accountHolder, due_date: dueDate,
    },
  };
}

export function cancelBuyerDeposit(db: Database, payment: Payment, reason: string) {
  payment.status = "cancelled";
  payment.metadata_json.cancel_reason = reason;
  payment.metadata_json.cancelled_at = new Date().toISOString();
  delete payment.metadata_json.order_input;
  audit(db, {
    actorId: payment.user_id, action: "payment_cancelled", targetTable: "payments",
    targetId: payment.id, after: { reason },
  });
}

export function pinLimited(db: Database, userId: string) {
  const since = Date.now() - 10 * 60_000;
  return db.audit_logs.filter((l) => l.actor_id === userId && l.action === "gift_card_pin_failed" &&
    Date.parse(l.created_at) > since).length >= 5;
}

function validCard(card: GiftCard | undefined, userId: string, brand: string): card is GiftCard {
  return !!card && card.source === "issued" && !!card.issued_by && card.provider === "mock" && card.brand === brand &&
    (card.owner_id === null || card.owner_id === userId) && isGiftCardUsable(card) &&
    (card.expires_at === null || Date.parse(card.expires_at) > Date.now()) &&
    Number.isSafeInteger(card.balance) && card.balance <= 100_000_000 && card.balance <= card.face_value;
}

export type BuyerGiftInput =
  | { method: "buy"; brand: string; amount: number; requestId: string }
  | { method: "pin"; brand: string; pin: string; amount?: number; requestId?: string };

interface Redemption {
  amount: number;
  orderNo: string;
  providerTxId: string;
  issued: IssuedGiftCard | null;
  existingId?: string;
  balance?: number;
}

const unavailable = "현재 이 상품권을 이용할 수 없습니다.";
const limited = "PIN 입력 오류가 반복되었습니다. 10분 후 다시 시도해 주세요.";

export async function prepareBuyerGift(db: Database, userId: string, input: BuyerGiftInput): Promise<Redemption | string> {
  const provider = getGiftCardProvider();
  if (provider.name !== "mock" || !getPointChargeOptions(db, userId).brands.some(b => b.key === input.brand)) return unavailable;
  ensureServicePaymentCollections(db);
  let existing: GiftCard | undefined;
  let issued: IssuedGiftCard | null = null;
  let amount: number;
  if (input.method === "pin") {
    if (pinLimited(db, userId)) return limited;
    existing = findGiftCardByPin(db, input.pin);
    if (!validCard(existing, userId, input.brand)) {
      return tx((current) => {
        if (pinLimited(current, userId)) return limited;
        audit(current, { actorId: userId, action: "gift_card_pin_failed" });
        return "사용할 수 없는 상품권입니다. 종류와 PIN, 사용 여부를 확인해 주세요.";
      });
    }
    // 충전은 잔액 전액, 주문은 배송비를 포함한 결제 금액만 사용한다.
    amount = input.amount ?? existing.balance;
    if (input.amount === undefined && amount < 1000) return "포인트는 1,000원부터 충전할 수 있습니다.";
    if (existing.balance < amount) return "상품권 잔액이 주문 금액보다 부족합니다.";
  } else {
    amount = input.amount;
    issued = await provider.issue({ brand: input.brand, amount, buyerId: userId });
  }
  const orderNo = genId();
  const redeemed = await provider.redeem({ providerRef: issued?.providerRef ?? existing?.provider_ref ?? null, amount, orderNo });
  if (!redeemed.success || !redeemed.providerTxId) return "상품권 사용에 실패했습니다.";
  return { amount, orderNo, providerTxId: redeemed.providerTxId, issued, existingId: existing?.id, balance: existing?.balance };
}

/** 중복 요청과 상품 상태를 확인한 후 호출한다. 성공하면 같은 트랜잭션에서 결제를 확정한다. */
export function applyBuyerGift(
  db: Database, userId: string, input: BuyerGiftInput, redemption: Redemption, paymentType: "point_charge" | "live_product",
): Payment | string {
  if (!getPointChargeOptions(db, userId).brands.some(b => b.key === input.brand)) return unavailable;
  ensureServicePaymentCollections(db);
  const { issued, amount, orderNo, providerTxId } = redemption;
  const now = new Date().toISOString();
  let card: GiftCard;
  if (input.method === "buy") {
    if (!issued || findGiftCardByPin(db, issued.pin)) return unavailable;
    card = {
      id: genId(), brand: input.brand, face_value: amount, balance: amount,
      pin_hash: hashPin(issued.pin), pin_masked: maskPin(issued.pin),
      owner_id: userId, status: "active", source: "purchased", purchase_payment_id: null,
      provider: "mock", provider_ref: issued.providerRef, issued_by: null,
      registered_at: now, expires_at: issued.expiresAt, created_at: now, updated_at: now,
    };
    db.gift_cards.push(card);
  } else {
    if (pinLimited(db, userId)) return limited;
    const found = findGiftCardByPin(db, input.pin);
    if (!validCard(found, userId, input.brand) || found.id !== redemption.existingId ||
        found.balance !== redemption.balance || found.balance < amount) {
      return "상품권 상태가 변경되었습니다. 다시 확인해 주세요.";
    }
    card = found;
  }
  const payment = createPayment(db, {
    userId, paymentType, amount,
    metadata: {
      charge_method: input.method, brand: card.brand, gift_card_id: card.id, order_no: orderNo,
      ...(input.requestId && { request_id: input.requestId }),
    },
  });
  payment.provider = "mock_gift_card";
  payment.provider_payment_id = providerTxId;
  const entry = { gift_card_id: card.id, user_id: userId, order_id: null };
  if (input.method === "buy") {
    card.purchase_payment_id = payment.id;
    addGiftCardTx(db, { ...entry, type: "purchase", amount, balance_after: amount, provider_tx_id: `mock_${payment.id}` });
    audit(db, { actorId: userId, action: "gift_card_purchased", targetTable: "gift_cards", targetId: card.id, after: { brand: card.brand, amount } });
  } else if (!card.owner_id) {
    card.owner_id = userId;
    card.registered_at = now;
    addGiftCardTx(db, { ...entry, type: "register", amount: card.balance, balance_after: card.balance, provider_tx_id: null });
  }
  card.balance -= amount;
  card.status = card.balance ? "active" : "used";
  card.updated_at = now;
  addGiftCardTx(db, { ...entry, type: "use", amount: -amount, balance_after: card.balance, provider_tx_id: providerTxId });
  return payment;
}
