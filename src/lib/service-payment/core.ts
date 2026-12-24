import { localSecret } from "../db";
import { BRAND_NAME } from "../brand";
import { createHash, randomBytes } from "crypto";
import type {
  Database,
  GiftCard,
  GiftCardTransaction,
  Payment,
  ServiceOrder,
  ServicePaymentSettings,
  UserVirtualAccount,
} from "../schema";
import { genId } from "../crypto";
import { audit, notify } from "../services";
import { DEFAULT_GIFT_CARD_AMOUNTS, GIFT_CARD_BRANDS, normalizePin } from "./catalog";

// ===========================================================================
// 서비스 이용대금 결제 도메인 로직 (서버 전용, db.tx() 내부에서 호출하는 동기 함수)
// 외부 PG 호출(비동기)은 server action 에서 tx 바깥에 수행하고 결과만 여기에 반영한다.
// ===========================================================================

const now = () => new Date().toISOString();

export function defaultServicePaymentSettings(db?: Database): ServicePaymentSettings {
  const footer = db?.settings.shorts_market_footer;
  const previousDefault = footer?.company_name === "셀러브리티" && !footer.business_number;
  return {
    bank_transfer_enabled: true,
    gift_card_enabled: true,
    virtual_account_bank: "신한은행",
    account_holder: previousDefault ? BRAND_NAME : footer?.company_name || BRAND_NAME,
    deposit_account_no: "",
    deposit_deadline_hours: 72,
    gift_card_brands: GIFT_CARD_BRANDS.map((b) => b.key),
    gift_card_purchase_amounts: DEFAULT_GIFT_CARD_AMOUNTS,
    notice: null,
  };
}

export function getServicePaymentSettings(db: Database): ServicePaymentSettings {
  const defaults = defaultServicePaymentSettings(db);
  const saved = db.settings.service_payment;
  if (!saved) return defaults;
  const settings = { ...defaults, ...saved };
  // 이전 기본값을 그대로 저장한 경우만 보완한다. 새로 저장한 목록에서는 같은 조합도 관리자 선택으로 존중한다.
  if (!("gift_card_catalog_version" in saved)) {
    if (saved.gift_card_brands?.join(",") === "lotte,shinsegae,hyundai,cultureland,booknlife") {
      settings.gift_card_brands = defaults.gift_card_brands;
    }
    if (saved.gift_card_purchase_amounts?.join(",") === "10000,50000,100000,500000") {
      settings.gift_card_purchase_amounts = defaults.gift_card_purchase_amounts;
    }
  }
  return settings;
}

export function ensureServicePaymentCollections(db: Database): void {
  if (!db.service_orders) db.service_orders = [];
  if (!db.gift_cards) db.gift_cards = [];
  if (!db.gift_card_transactions) db.gift_card_transactions = [];
  if (!db.user_virtual_accounts) db.user_virtual_accounts = [];
}

/** 주문번호: SP + YYMMDD + 6자리 */
export function genOrderNo(): string {
  const d = new Date(Date.now() + 9 * 3600 * 1000); // KST
  const ymd = d.toISOString().slice(2, 10).replace(/-/g, "");
  const rand = randomBytes(4).readUInt32BE(0) % 1_000_000;
  return `SP${ymd}${String(rand).padStart(6, "0")}`;
}

export function hashPin(pin: string): string {
  const pepper = process.env.CELEBRITY_GIFT_CARD_PIN_PEPPER || localSecret("pin");
  return createHash("sha256").update(`${pepper}:${normalizePin(pin)}`).digest("hex");
}

export function findGiftCardByPin(db: Database, pin: string): GiftCard | undefined {
  const h = hashPin(pin);
  return db.gift_cards.find((g) => g.pin_hash === h);
}

export function activeVirtualAccount(db: Database, userId: string, provider?: string): UserVirtualAccount | undefined {
  return db.user_virtual_accounts.find((v) => v.user_id === userId && v.status === "active" && (!provider || v.provider === provider));
}

// 기존 회사 계좌 주문도 provider가 mock으로 기록되어 있으므로 실제 발급 계좌와 대조한다.
export function isTestDeposit(db: Database, order: ServiceOrder): boolean {
  return order.method === "bank_transfer" && order.provider === "mock" && db.user_virtual_accounts.some(
    (v) => v.user_id === order.user_id && v.provider === "mock" && v.account_no === order.virtual_account?.account_no
  );
}

export function addGiftCardTx(
  db: Database,
  p: Omit<GiftCardTransaction, "id" | "created_at">
): GiftCardTransaction {
  const t: GiftCardTransaction = { id: genId(), created_at: now(), ...p };
  db.gift_card_transactions.push(t);
  return t;
}

/** 입금 기한이 지났는데 아직 입금 대기인 주문인지 */
export const isOverdue = (o: ServiceOrder) =>
  o.status === "awaiting_deposit" && !!o.deposit_deadline && Date.parse(o.deposit_deadline) < Date.now();

/** 입금 기한이 지난 입금대기 주문을 만료 처리. @returns 변경 건수 */
export function expireOverdueOrders(db: Database): number {
  let n = 0;
  for (const o of db.service_orders) {
    if (isOverdue(o)) {
      o.status = "expired";
      o.updated_at = now();
      const pay = o.payment_id ? db.payments.find((p) => p.id === o.payment_id) : undefined;
      if (pay && pay.status === "pending") pay.status = "cancelled";
      n++;
    }
  }
  return n;
}

export function createMirrorPayment(
  db: Database,
  p: { userId: string; type: Payment["payment_type"]; amount: number; status: Payment["status"]; provider: string; providerPaymentId: string | null; metadata: Record<string, unknown> }
): Payment {
  const pay: Payment = {
    id: genId(),
    user_id: p.userId,
    payment_type: p.type,
    amount: p.amount,
    status: p.status,
    provider: p.provider,
    provider_payment_id: p.providerPaymentId,
    metadata_json: p.metadata,
    created_at: now(),
    paid_at: p.status === "paid" ? now() : null,
  };
  db.payments.push(pay);
  return pay;
}

/**
 * 결제가 끝나면 작업을 접수한다. 진행과 완료는 최고관리자가 서비스 이용대금 화면에서 바꾼다.
 */
export function applyServiceOrderEffects(db: Database, order: ServiceOrder, actorId: string | null): void {
  order.progress = "received";
  order.progress_at = now();
  if (actorId !== order.user_id) notify(db, order.user_id, `[${order.order_no}] 이용대금 입금이 확인되어 작업을 접수했습니다.`, "/creator/service-payment");
  audit(db, {
    actorId,
    action: "service_order_paid",
    targetTable: "service_orders",
    targetId: order.id,
    after: { order_no: order.order_no, method: order.method, amount: order.total_amount },
  });
}

/** 입금 확인 → 결제 완료 (관리자 수동 확인 / PG 웹훅 공용). 멱등. */
export function markOrderDeposited(
  db: Database,
  order: ServiceOrder,
  p: { amount: number; depositorName?: string | null; providerTxId?: string | null; actorId: string | null }
): { ok: boolean; message: string } {
  if (order.status === "paid") return { ok: true, message: "이미 결제 완료된 주문입니다." };
  if (order.status !== "awaiting_deposit" && order.status !== "expired") {
    return { ok: false, message: "입금 대기 상태의 주문만 확인할 수 있습니다." };
  }
  order.deposited_amount = p.amount;
  order.updated_at = now();
  if (p.amount !== order.total_amount) {
    order.admin_memo = [order.admin_memo, `입금액 불일치: ${p.amount.toLocaleString()}원 입금 (${now()})`]
      .filter(Boolean)
      .join("\n");
    return { ok: false, message: `입금액(${p.amount.toLocaleString()}원)이 결제 금액과 다릅니다.` };
  }
  order.status = "paid";
  order.paid_at = now();
  if (p.providerTxId) order.provider_tx_id = p.providerTxId;
  if (p.depositorName) order.depositor_name = p.depositorName;
  const pay = order.payment_id ? db.payments.find((x) => x.id === order.payment_id) : undefined;
  if (pay) {
    pay.status = "paid";
    pay.paid_at = now();
    if (p.providerTxId) pay.provider_payment_id = p.providerTxId;
  }
  applyServiceOrderEffects(db, order, p.actorId);
  return { ok: true, message: "입금이 확인되어 결제가 완료되었습니다." };
}

/** 주문 취소 (입금대기/견적대기만) */
export function cancelOrder(
  db: Database,
  order: ServiceOrder,
  p: { reason: string | null; actorId: string | null }
): { ok: boolean; message: string } {
  if (!["awaiting_deposit", "quote_requested", "expired"].includes(order.status)) {
    return { ok: false, message: "취소할 수 없는 상태입니다." };
  }
  order.status = "cancelled";
  order.cancel_reason = p.reason;
  order.cancelled_at = now();
  order.updated_at = now();
  const pay = order.payment_id ? db.payments.find((x) => x.id === order.payment_id) : undefined;
  if (pay && pay.status === "pending") pay.status = "cancelled";
  if (p.actorId !== order.user_id) notify(db, order.user_id, `[${order.order_no}] 이용대금 주문이 취소되었습니다.${p.reason ? ` 사유: ${p.reason}` : ""}`, "/creator/service-payment");
  audit(db, { actorId: p.actorId, action: "service_order_cancelled", targetTable: "service_orders", targetId: order.id, after: { reason: p.reason } });
  return { ok: true, message: "주문이 취소되었습니다." };
}

/** 결제 완료 주문 환불. 상품권 결제분은 잔액 복원, 계좌이체분은 별도 송금 필요(메모 기록). */
export function refundOrder(
  db: Database,
  order: ServiceOrder,
  p: { reason: string | null; actorId: string | null }
): { ok: boolean; message: string } {
  if (order.status !== "paid") return { ok: false, message: "결제 완료된 주문만 환불할 수 있습니다." };
  for (const u of order.gift_card_usages) {
    const card = db.gift_cards.find((g) => g.id === u.gift_card_id);
    if (!card) continue;
    card.balance += u.amount;
    if (card.status === "used") card.status = "active";
    card.updated_at = now();
    addGiftCardTx(db, { gift_card_id: card.id, user_id: order.user_id, type: "refund", amount: u.amount, balance_after: card.balance, order_id: order.id, provider_tx_id: u.provider_tx_id });
  }
  order.status = "refunded";
  order.cancel_reason = p.reason;
  order.cancelled_at = now();
  order.updated_at = now();
  const pay = order.payment_id ? db.payments.find((x) => x.id === order.payment_id) : undefined;
  if (pay) pay.status = "refunded";
  notify(db, order.user_id, `[${order.order_no}] 이용대금이 환불되었습니다.`, "/creator/service-payment");
  audit(db, { actorId: p.actorId, action: "service_order_refunded", targetTable: "service_orders", targetId: order.id, after: { reason: p.reason } });
  return {
    ok: true,
    message: order.method === "gift_card" ? "환불되었습니다. 상품권 잔액이 복원되었습니다." : isTestDeposit(db, order) ? "테스트 입금이 환불 처리되었습니다. 실제로 송금하지 마세요." : "환불 처리되었습니다. 계좌이체 금액은 별도 송금이 필요합니다.",
  };
}

/** 상품권 차감 계획: 보유 카드 순서대로 total 을 채운다 */
export function planGiftCardUsage(
  cards: GiftCard[],
  total: number
): { ok: true; plan: { card: GiftCard; amount: number }[] } | { ok: false; shortage: number } {
  let remaining = total;
  const plan: { card: GiftCard; amount: number }[] = [];
  for (const c of cards) {
    if (remaining <= 0) break;
    const use = Math.min(c.balance, remaining);
    if (use > 0) {
      plan.push({ card: c, amount: use });
      remaining -= use;
    }
  }
  if (remaining > 0) return { ok: false, shortage: remaining };
  return { ok: true, plan };
}

export function isGiftCardUsable(card: GiftCard): boolean {
  if (card.status !== "active" || card.balance <= 0) return false;
  if (card.expires_at && new Date(card.expires_at).getTime() < Date.now()) return false;
  return true;
}

/** 구매한 뒤 한 번도 쓰지 않은 상품권인지 */
export function canRefundGiftCard(db: Database, card: GiftCard): boolean {
  return card.source === "purchased" && card.balance > 0 && card.balance === card.face_value &&
    db.payments.some((p) => p.id === card.purchase_payment_id && p.payment_type === "gift_card_purchase" && p.status === "paid");
}

/** 쓰지 않은 상품권의 구매를 취소한다. 상품권은 다시 쓸 수 없게 된다. */
export function refundGiftCard(db: Database, cardId: string, actorId: string): { ok: boolean; message: string } {
  const card = db.gift_cards.find((g) => g.id === cardId);
  if (!card || !canRefundGiftCard(db, card)) return { ok: false, message: "구매한 뒤 사용하지 않은 상품권만 환불할 수 있습니다." };
  const payment = db.payments.find((p) => p.id === card.purchase_payment_id)!;
  const amount = card.balance;
  card.balance = 0;
  card.status = "void";
  card.updated_at = now();
  addGiftCardTx(db, { gift_card_id: card.id, user_id: card.owner_id, type: "void", amount: -amount, balance_after: 0, order_id: null, provider_tx_id: payment.provider_payment_id });
  payment.status = "refunded";
  payment.metadata_json = { ...payment.metadata_json, refunded_at: now() };
  notify(db, payment.user_id, `구매한 상품권 ${amount.toLocaleString("ko-KR")}원이 환불되었습니다. 해당 상품권은 더 이상 쓸 수 없습니다.`, "/creator/service-payment");
  audit(db, { actorId, action: "payment_refunded", targetTable: "payments", targetId: payment.id, after: { amount, gift_card_id: card.id } });
  return { ok: true, message: "상품권 구매를 환불했습니다." };
}
