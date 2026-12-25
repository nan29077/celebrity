"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getDb, tx } from "../db";
import { getCurrentUser } from "../auth";
import { genId } from "../crypto";
import { audit, notify } from "../services";
import { displayName, type Database, type GiftCard, type Profile, type ServiceOrder, type ServicePaymentSettings, type UserVirtualAccount } from "../schema";
import { beforeGateway, fullReview, mockAllowed } from "../payment/provider";
import { prepareCheckout, type CheckoutDraft } from "../payment/draft";
import { getVirtualAccountProvider } from "../payment/virtual-account-provider";
import { getGiftCardProvider } from "../payment/gift-card-provider";
import {
  GIFT_CARD_BRANDS,
  computeServiceItems,
  formatPin,
  giftCardBrandLabel,
  isValidPinFormat,
  maskPin,
  normalizePin,
  type ComputedServiceItem,
  type ServiceSelection,
} from "../service-payment/catalog";
import {
  activeVirtualAccount,
  addGiftCardTx,
  applyServiceOrderEffects,
  cancelOrder,
  createMirrorPayment,
  ensureServicePaymentCollections,
  expireOverdueOrders,
  findGiftCardByPin,
  genOrderNo,
  getServicePaymentSettings,
  hashPin,
  isGiftCardUsable,
  isOverdue,
  isTestDeposit,
  markOrderDeposited,
  planGiftCardUsage,
  refundGiftCard,
  refundOrder,
} from "../service-payment/core";

// ===========================================================================
// 서비스 이용대금 결제 서버 액션
// ===========================================================================

export type ServicePaymentResult<T = undefined> = { ok: boolean; message: string; data?: T; gateway?: CheckoutDraft };

const ALLOWED_ROLES: Profile["role"][] = ["creator"];
const MAX_ORDER_TOTAL = 50_000_000;
const MAX_OPEN_DEPOSIT_ORDERS = 5;
const PIN_FAIL_LIMIT = 5; // 10분 내 실패 허용 횟수
const GIFT_CARD_DAILY_PURCHASE_LIMIT = 1_000_000;

const now = () => new Date().toISOString();

function revalidateAll() {
  revalidatePath("/creator/service-payment");
  revalidatePath("/admin/service-payments");
  revalidatePath("/admin/payments");
}

async function currentPayer(): Promise<Profile | null> {
  const u = await getCurrentUser();
  if (!u || !ALLOWED_ROLES.includes(u.role) || u.status !== "active" || !u.is_partner) return null;
  return u;
}

async function currentAdmin(): Promise<Profile | null> {
  const u = await getCurrentUser();
  return u && u.role === "admin" ? u : null;
}

function snapshot(): Database {
  const db = getDb();
  ensureServicePaymentCollections(db);
  return db;
}

function newOrder(p: Partial<ServiceOrder> & Pick<ServiceOrder, "order_no" | "user_id" | "method" | "items" | "total_amount" | "status" | "provider">): ServiceOrder {
  return {
    id: genId(),
    payment_id: null,
    virtual_account: null,
    depositor_name: null,
    deposit_deadline: null,
    deposited_amount: null,
    cash_receipt: null,
    gift_card_usages: [],
    provider_tx_id: null,
    memo: null,
    admin_memo: null,
    cancel_reason: null,
    created_at: now(),
    updated_at: now(),
    paid_at: null,
    cancelled_at: null,
    ...p,
  };
}

/** 견적 서비스만 별도 주문(견적 대기)으로 접수 */
function pushQuoteOrder(db: Database, userId: string, quotes: ComputedServiceItem[], memo: string | null): ServiceOrder | null {
  if (quotes.length === 0) return null;
  const o = newOrder({
    order_no: genOrderNo(),
    user_id: userId,
    method: "quote",
    items: quotes,
    total_amount: 0,
    status: "quote_requested",
    provider: "manual",
    memo,
  });
  db.service_orders.push(o);
  audit(db, { actorId: userId, action: "service_quote_requested", targetTable: "service_orders", targetId: o.id });
  return o;
}

/** 회사 계좌를 회원의 입금 계좌로 저장한다. 계좌가 바뀌면 새 번호로 고친다. */
function companyAccount(user: Profile, settings: ServicePaymentSettings): UserVirtualAccount | null {
  if (!settings.deposit_account_no) return null;
  const account = { bank_name: settings.virtual_account_bank, account_no: settings.deposit_account_no, account_holder: settings.account_holder };
  return tx((db) => {
    ensureServicePaymentCollections(db);
    const existing = activeVirtualAccount(db, user.id);
    if (existing?.provider === "manual") return Object.assign(existing, account);
    if (existing) existing.status = "closed";
    const va: UserVirtualAccount = { id: genId(), user_id: user.id, ...account, provider: "manual", provider_ref: null, status: "active", created_at: now() };
    db.user_virtual_accounts.push(va);
    return va;
  });
}

async function ensureVirtualAccount(user: Profile, settings: ServicePaymentSettings): Promise<UserVirtualAccount | null> {
  const provider = getVirtualAccountProvider();
  // 테스트 가상계좌는 실제로 없는 번호다. 운영에서는 관리자가 등록한 회사 계좌로 안내한다.
  if (provider.name === "mock" && !mockAllowed()) return companyAccount(user, settings);
  const existing = activeVirtualAccount(snapshot(), user.id, provider.name);
  if (existing) return existing;
  const issued = await provider.issueFixedAccount({
    userId: user.id,
    holderName: settings.account_holder,
    bankName: settings.virtual_account_bank,
    customerName: user.name,
  });
  return tx((db) => {
    ensureServicePaymentCollections(db);
    const again = activeVirtualAccount(db, user.id);
    if (again?.provider === provider.name) return again;
    if (again) again.status = "closed";
    const va: UserVirtualAccount = {
      id: genId(),
      user_id: user.id,
      bank_name: issued.bankName,
      account_no: issued.accountNo,
      account_holder: issued.accountHolder,
      provider: provider.name,
      provider_ref: issued.providerRef,
      status: "active",
      created_at: now(),
    };
    db.user_virtual_accounts.push(va);
    audit(db, { actorId: user.id, action: "virtual_account_issued", targetTable: "user_virtual_accounts", targetId: va.id });
    return va;
  });
}

export interface OrderSummary {
  order_no: string;
  total_amount: number;
  status: ServiceOrder["status"];
  bank_name?: string;
  account_no?: string;
  account_holder?: string;
  test_deposit?: boolean;
  deposit_deadline?: string | null;
  quote_order_no?: string | null;
  gift_card_usages?: { brand: string; pin_masked: string; amount: number }[];
}

// --- 계좌이체(가상계좌) 결제 신청 -------------------------------------------
const bankSchema = z.object({
  depositor_name: z.string().trim().min(1, "입금자명을 입력하세요.").max(20, "입금자명은 20자 이내로 입력하세요."),
  cash_receipt_type: z.enum(["none", "income", "expense"]),
  cash_receipt_identifier: z.string().trim().optional().nullable(),
  memo: z.string().trim().max(500).optional().nullable(),
});

export async function createBankTransferOrderAction(input: {
  selections: ServiceSelection[];
  depositor_name: string;
  cash_receipt_type: "none" | "income" | "expense";
  cash_receipt_identifier?: string | null;
  memo?: string | null;
}): Promise<ServicePaymentResult<OrderSummary>> {
  const user = await currentPayer();
  if (!user) return { ok: false, message: "결제 권한이 없습니다. 다시 로그인해주세요." };

  const parsed = bankSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "입력값을 확인하세요." };
  const d = parsed.data;

  let receiptId: string | null = null;
  if (d.cash_receipt_type !== "none") {
    const digits = (d.cash_receipt_identifier ?? "").replace(/\D/g, "");
    if (d.cash_receipt_type === "income" && !/^01\d{8,9}$/.test(digits)) {
      return { ok: false, message: "현금영수증 휴대폰 번호를 정확히 입력하세요." };
    }
    if (d.cash_receipt_type === "expense" && !/^\d{10}$/.test(digits)) {
      return { ok: false, message: "사업자등록번호 10자리를 입력하세요." };
    }
    receiptId = digits;
  }

  const calc = computeServiceItems(input.selections);
  if (!calc.ok) return { ok: false, message: calc.message };

  const db0 = snapshot();
  const settings = getServicePaymentSettings(db0);

  // 견적 서비스만 선택된 경우 → 견적 요청만 접수
  if (calc.payable.length === 0) {
    const q = tx((db) => {
      ensureServicePaymentCollections(db);
      return pushQuoteOrder(db, user.id, calc.quotes, d.memo ?? null);
    });
    revalidateAll();
    return {
      ok: true,
      message: "견적 요청이 접수되었습니다. 담당자가 확인 후 견적을 안내드립니다.",
      data: { order_no: q!.order_no, total_amount: 0, status: "quote_requested" },
    };
  }

  if (!settings.bank_transfer_enabled) return { ok: false, message: "현재 계좌이체 결제를 이용할 수 없습니다." };
  if (calc.total <= 0 || calc.total > MAX_ORDER_TOTAL) {
    return { ok: false, message: `1회 결제 금액은 ${MAX_ORDER_TOTAL.toLocaleString()}원 이하로 신청해주세요.` };
  }
  const open = db0.service_orders.filter((o) => o.user_id === user.id && o.status === "awaiting_deposit").length;
  if (open >= MAX_OPEN_DEPOSIT_ORDERS) {
    return { ok: false, message: `입금 대기 중인 주문이 ${open}건 있습니다. 기존 주문을 입금하거나 취소한 뒤 신청해주세요.` };
  }

  if (beforeGateway()) return prepareCheckout(user.id, "service", {
    title: calc.payable.map(i => i.service_name).join(", "), amount: calc.total, method: "가상계좌", detail: d.depositor_name,
  });
  const va = await ensureVirtualAccount(user, settings);
  if (!va) return { ok: false, message: "입금 계좌를 준비하고 있습니다. 관리자에게 문의해 주세요." };
  const orderNo = genOrderNo();
  const deadline = new Date(Date.now() + settings.deposit_deadline_hours * 3600 * 1000).toISOString();
  const reg = va.provider === "manual" ? { providerTxId: null } : await getVirtualAccountProvider().registerDepositRequest({
    orderNo,
    amount: calc.total,
    accountNo: va.account_no,
    dueDate: deadline,
    customerName: user.name,
  });

  const result = tx((db) => {
    ensureServicePaymentCollections(db);
    expireOverdueOrders(db);
    const pay = createMirrorPayment(db, {
      userId: user.id,
      type: "service_fee",
      amount: calc.total,
      status: "pending",
      provider: `va:${va.provider}`,
      providerPaymentId: reg.providerTxId,
      metadata: { order_no: orderNo, method: "bank_transfer" },
    });
    const order = newOrder({
      order_no: orderNo,
      user_id: user.id,
      method: "bank_transfer",
      items: calc.payable,
      total_amount: calc.total,
      status: "awaiting_deposit",
      provider: va.provider,
      provider_tx_id: reg.providerTxId,
      payment_id: pay.id,
      virtual_account: { bank_name: va.bank_name, account_no: va.account_no, account_holder: va.account_holder },
      depositor_name: d.depositor_name,
      deposit_deadline: deadline,
      cash_receipt: { type: d.cash_receipt_type, identifier: receiptId },
      memo: d.memo ?? null,
    });
    pay.metadata_json.order_id = order.id;
    db.service_orders.push(order);
    const q = pushQuoteOrder(db, user.id, calc.quotes, d.memo ?? null);
    audit(db, { actorId: user.id, action: "service_order_created", targetTable: "service_orders", targetId: order.id, after: { order_no: orderNo, amount: calc.total } });
    return { order, quote: q };
  });

  revalidateAll();
  return {
    ok: true,
    message: va.provider === "mock" ? "가상계좌가 발급되었습니다. 입금 기한을 확인해 주세요." : "결제 신청이 완료되었습니다. 입금 기한 내에 아래 계좌로 입금해주세요.",
    data: {
      order_no: result.order.order_no,
      total_amount: result.order.total_amount,
      status: result.order.status,
      bank_name: va.bank_name,
      account_no: va.account_no,
      account_holder: va.account_holder,
      test_deposit: va.provider === "mock",
      deposit_deadline: deadline,
      quote_order_no: result.quote?.order_no ?? null,
    },
  };
}

// --- 상품권 PIN 확인/등록 -----------------------------------------------------
export interface GiftCardView {
  id: string;
  brand: string;
  brand_label: string;
  balance: number;
  face_value: number;
  pin_masked: string;
}

function toView(c: GiftCard): GiftCardView {
  return { id: c.id, brand: c.brand, brand_label: giftCardBrandLabel(c.brand), balance: c.balance, face_value: c.face_value, pin_masked: c.pin_masked };
}

function recentPinFailures(db: Database, userId: string): number {
  const since = Date.now() - 10 * 60 * 1000;
  return db.audit_logs.filter((l) => l.actor_id === userId && l.action === "gift_card_pin_failed" && new Date(l.created_at).getTime() > since).length;
}

function recordPinFailure(userId: string, pin: string) {
  tx((db) => audit(db, { actorId: userId, action: "gift_card_pin_failed", after: { pin_masked: maskPin(pin) } }));
}

export async function verifyGiftCardPinAction(pin: string, brand?: string): Promise<ServicePaymentResult<GiftCardView>> {
  const user = await currentPayer();
  if (!user) return { ok: false, message: "결제 권한이 없습니다. 다시 로그인해주세요." };
  const db0 = snapshot();
  const settings = getServicePaymentSettings(db0);
  if (!settings.gift_card_enabled) return { ok: false, message: "현재 상품권 결제를 이용할 수 없습니다." };
  if (recentPinFailures(db0, user.id) >= PIN_FAIL_LIMIT) {
    return { ok: false, message: "PIN 입력 오류가 반복되어 10분간 상품권 등록이 제한됩니다." };
  }
  if (!isValidPinFormat(pin)) {
    return { ok: false, message: "PIN 번호 형식이 올바르지 않습니다. (16자리 영문/숫자)" };
  }

  let card = findGiftCardByPin(db0, pin);

  // 내부에 없는 PIN → 발행사 조회 (실 연동 시)
  if (!card) {
    const provider = getGiftCardProvider();
    const inq = await provider.inquire({ pin: normalizePin(pin) });
    if (!inq.found || !inq.brand || !inq.balance) {
      recordPinFailure(user.id, pin);
      return { ok: false, message: "유효하지 않은 상품권 PIN 번호입니다." };
    }
    if (!settings.gift_card_brands.includes(inq.brand) || (brand && inq.brand !== brand)) {
      return { ok: false, message: "상품권 종류와 PIN 번호를 다시 확인해 주세요." };
    }
    card = tx((db) => {
      ensureServicePaymentCollections(db);
      const exists = findGiftCardByPin(db, pin);
      if (exists) return exists;
      const c: GiftCard = {
        id: genId(),
        brand: inq.brand!,
        face_value: inq.faceValue ?? inq.balance!,
        balance: inq.balance!,
        pin_hash: hashPin(pin),
        pin_masked: maskPin(pin),
        owner_id: user.id,
        status: "active",
        source: "registered",
        purchase_payment_id: null,
        provider: provider.name,
        provider_ref: inq.providerRef ?? null,
        issued_by: null,
        registered_at: now(),
        expires_at: inq.expiresAt ?? null,
        created_at: now(),
        updated_at: now(),
      };
      db.gift_cards.push(c);
      addGiftCardTx(db, { gift_card_id: c.id, user_id: user.id, type: "register", amount: c.balance, balance_after: c.balance, order_id: null, provider_tx_id: null });
      return c;
    });
  }

  if (card.owner_id && card.owner_id !== user.id) {
    recordPinFailure(user.id, pin);
    return { ok: false, message: "이미 다른 회원이 등록한 상품권입니다." };
  }
  if (!settings.gift_card_brands.includes(card.brand)) {
    return { ok: false, message: `${giftCardBrandLabel(card.brand)}은(는) 현재 사용할 수 없는 상품권입니다.` };
  }
  if (brand && card.brand !== brand) return { ok: false, message: "선택한 상품권 종류와 PIN 번호가 일치하지 않습니다." };
  if (!isGiftCardUsable(card)) {
    const reason = card.status === "void" ? "사용이 중지된 상품권입니다." : card.status === "expired" || (card.expires_at && new Date(card.expires_at) < new Date()) ? "유효기간이 만료된 상품권입니다." : "이미 사용 완료된 상품권입니다.";
    return { ok: false, message: reason };
  }

  // 미등록 상품권 → 본인 계정에 등록
  if (!card.owner_id) {
    const cardId = card.id;
    card = tx((db) => {
      const c = db.gift_cards.find((g) => g.id === cardId)!;
      if (c.owner_id && c.owner_id !== user.id) return c;
      c.owner_id = user.id;
      c.registered_at = now();
      c.updated_at = now();
      addGiftCardTx(db, { gift_card_id: c.id, user_id: user.id, type: "register", amount: c.balance, balance_after: c.balance, order_id: null, provider_tx_id: null });
      return c;
    });
    if (card.owner_id !== user.id) return { ok: false, message: "이미 다른 회원이 등록한 상품권입니다." };
    revalidateAll();
  }

  return { ok: true, message: `${giftCardBrandLabel(card.brand)} 잔액 ${card.balance.toLocaleString()}원이 확인되었습니다.`, data: toView(card) };
}

// --- 상품권으로 결제 ---------------------------------------------------------
export async function payWithGiftCardsAction(input: {
  selections: ServiceSelection[];
  gift_card_ids: string[];
  memo?: string | null;
}): Promise<ServicePaymentResult<OrderSummary>> {
  const user = await currentPayer();
  if (!user) return { ok: false, message: "결제 권한이 없습니다. 다시 로그인해주세요." };

  const calc = computeServiceItems(input.selections);
  if (!calc.ok) return { ok: false, message: calc.message };
  const memo = input.memo ? String(input.memo).slice(0, 500) : null;

  if (calc.payable.length === 0) {
    const q = tx((db) => {
      ensureServicePaymentCollections(db);
      return pushQuoteOrder(db, user.id, calc.quotes, memo);
    });
    revalidateAll();
    return { ok: true, message: "견적 요청이 접수되었습니다.", data: { order_no: q!.order_no, total_amount: 0, status: "quote_requested" } };
  }

  const db0 = snapshot();
  const settings = getServicePaymentSettings(db0);
  if (!settings.gift_card_enabled) return { ok: false, message: "현재 상품권 결제를 이용할 수 없습니다." };
  if (calc.total > MAX_ORDER_TOTAL) return { ok: false, message: "결제 금액이 한도를 초과했습니다." };

  const ids = Array.from(new Set(input.gift_card_ids ?? []));
  if (ids.length === 0) return { ok: false, message: "사용할 상품권을 등록해주세요." };
  const cards: GiftCard[] = [];
  for (const id of ids) {
    const c = db0.gift_cards.find((g) => g.id === id);
    if (!c || c.owner_id !== user.id) return { ok: false, message: "사용할 수 없는 상품권이 포함되어 있습니다." };
    if (!isGiftCardUsable(c) || !settings.gift_card_brands.includes(c.brand)) {
      return { ok: false, message: `${c.pin_masked} 상품권은 사용할 수 없습니다.` };
    }
    cards.push(c);
  }
  const plan = planGiftCardUsage(cards, calc.total);
  if (!plan.ok) return { ok: false, message: `상품권 잔액이 ${plan.shortage.toLocaleString()}원 부족합니다.` };

  if (beforeGateway()) return prepareCheckout(user.id, "service", {
    title: calc.payable.map(i => i.service_name).join(", "), amount: calc.total, method: "상품권", detail: `보유 상품권 ${plan.plan.length}장`,
  });
  // 발행사 차감 (실 연동 시 외부 API). 실패 시 이미 차감된 건은 취소.
  const provider = getGiftCardProvider();
  const orderNo = genOrderNo();
  const redeemed: { cardId: string; amount: number; providerTxId: string | null }[] = [];
  const rollback = async () => {
    for (const r of redeemed) await provider.cancelRedeem({ providerTxId: r.providerTxId, amount: r.amount });
  };
  for (const p of plan.plan) {
    const r = await provider.redeem({ providerRef: p.card.provider_ref, amount: p.amount, orderNo });
    if (!r.success) {
      await rollback();
      return { ok: false, message: r.message ?? "상품권 사용 처리에 실패했습니다. 잠시 후 다시 시도해주세요." };
    }
    redeemed.push({ cardId: p.card.id, amount: p.amount, providerTxId: r.providerTxId });
  }

  const result = tx((db) => {
    ensureServicePaymentCollections(db);
    // 동시성 재검증
    for (const r of redeemed) {
      const c = db.gift_cards.find((g) => g.id === r.cardId);
      if (!c || c.owner_id !== user.id || !isGiftCardUsable(c) || c.balance < r.amount) return null;
    }
    const usages = redeemed.map((r) => {
      const c = db.gift_cards.find((g) => g.id === r.cardId)!;
      c.balance -= r.amount;
      if (c.balance === 0) c.status = "used";
      c.updated_at = now();
      return { card: c, r };
    });
    const pay = createMirrorPayment(db, {
      userId: user.id,
      type: "service_fee",
      amount: calc.total,
      status: "paid",
      provider: `gift_card:${provider.name}`,
      providerPaymentId: redeemed.map((r) => r.providerTxId).filter(Boolean).join(",") || null,
      metadata: { order_no: orderNo, method: "gift_card" },
    });
    const order = newOrder({
      order_no: orderNo,
      user_id: user.id,
      method: "gift_card",
      items: calc.payable,
      total_amount: calc.total,
      status: "paid",
      provider: provider.name,
      payment_id: pay.id,
      paid_at: now(),
      memo,
      gift_card_usages: usages.map(({ card, r }) => ({
        gift_card_id: card.id,
        brand: card.brand,
        pin_masked: card.pin_masked,
        amount: r.amount,
        provider_tx_id: r.providerTxId,
      })),
    });
    pay.metadata_json.order_id = order.id;
    db.service_orders.push(order);
    for (const { card, r } of usages) {
      addGiftCardTx(db, { gift_card_id: card.id, user_id: user.id, type: "use", amount: -r.amount, balance_after: card.balance, order_id: order.id, provider_tx_id: r.providerTxId });
    }
    const q = pushQuoteOrder(db, user.id, calc.quotes, memo);
    applyServiceOrderEffects(db, order, user.id);
    return { order, quote: q };
  });

  if (!result) {
    await rollback();
    return { ok: false, message: "상품권 잔액이 변경되었습니다. 다시 시도해주세요." };
  }

  revalidateAll();
  return {
    ok: true,
    message: "상품권 결제가 완료되었습니다.",
    data: {
      order_no: result.order.order_no,
      total_amount: result.order.total_amount,
      status: result.order.status,
      quote_order_no: result.quote?.order_no ?? null,
      gift_card_usages: result.order.gift_card_usages.map((u) => ({ brand: giftCardBrandLabel(u.brand), pin_masked: u.pin_masked, amount: u.amount })),
    },
  };
}

// --- 상품권 구매 -------------------------------------------------------------
export interface PurchasedGiftCard extends GiftCardView {
  pin: string; // 1회만 노출
  expires_at: string | null;
}

export async function purchaseGiftCardAction(input: { brand: string; amount: number }): Promise<ServicePaymentResult<PurchasedGiftCard>> {
  const user = await currentPayer();
  if (!user) return { ok: false, message: "결제 권한이 없습니다. 다시 로그인해주세요." };
  const db0 = snapshot();
  const settings = getServicePaymentSettings(db0);
  if (!settings.gift_card_enabled) return { ok: false, message: "현재 상품권 구매를 이용할 수 없습니다." };
  if (!settings.gift_card_brands.includes(input.brand)) return { ok: false, message: "구매할 수 없는 상품권 종류입니다." };
  const amount = Math.floor(Number(input.amount));
  if (!settings.gift_card_purchase_amounts.includes(amount)) return { ok: false, message: "구매 금액을 다시 선택해주세요." };

  const today = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 10);
  const boughtToday = db0.payments
    .filter((p) => p.user_id === user.id && p.payment_type === "gift_card_purchase" && p.status === "paid")
    .filter((p) => new Date(new Date(p.created_at).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10) === today)
    .reduce((s, p) => s + p.amount, 0);
  if (boughtToday + amount > GIFT_CARD_DAILY_PURCHASE_LIMIT) {
    return { ok: false, message: `상품권은 1일 최대 ${GIFT_CARD_DAILY_PURCHASE_LIMIT.toLocaleString()}원까지 구매할 수 있습니다.` };
  }

  if (beforeGateway()) return prepareCheckout(user.id, "service-gift", {
    title: "상품권 구매", amount, method: "상품권", detail: giftCardBrandLabel(input.brand),
  });
  // 1) 구매 결제. 상품권 발행사와 카드 결제를 연동하기 전까지는 테스트 결제만 있다.
  if (!mockAllowed()) return { ok: false, message: "상품권 구매는 준비 중입니다. 계좌이체를 이용해 주세요." };
  const pay = tx((db) =>
    createMirrorPayment(db, {
      userId: user.id,
      type: "gift_card_purchase",
      amount,
      status: "pending",
      provider: "mock",
      providerPaymentId: null,
      metadata: { brand: input.brand },
    })
  );

  // 2) 상품권 발행
  const gcProvider = getGiftCardProvider();
  const issued = await gcProvider.issue({ brand: input.brand, amount, buyerId: user.id });

  const card = tx((db) => {
    ensureServicePaymentCollections(db);
    const p = db.payments.find((x) => x.id === pay.id)!;
    p.status = "paid";
    p.paid_at = now();
    p.provider_payment_id = `mock_${pay.id}`;
    const c: GiftCard = {
      id: genId(),
      brand: input.brand,
      face_value: amount,
      balance: amount,
      pin_hash: hashPin(issued.pin),
      pin_masked: maskPin(issued.pin),
      owner_id: user.id,
      status: "active",
      source: "purchased",
      purchase_payment_id: p.id,
      provider: gcProvider.name,
      provider_ref: issued.providerRef,
      issued_by: null,
      registered_at: now(),
      expires_at: issued.expiresAt,
      created_at: now(),
      updated_at: now(),
    };
    db.gift_cards.push(c);
    p.metadata_json.gift_card_id = c.id;
    addGiftCardTx(db, { gift_card_id: c.id, user_id: user.id, type: "purchase", amount, balance_after: amount, order_id: null, provider_tx_id: `mock_${pay.id}` });
    audit(db, { actorId: user.id, action: "gift_card_purchased", targetTable: "gift_cards", targetId: c.id, after: { brand: c.brand, amount } });
    return c;
  });

  revalidateAll();
  return {
    ok: true,
    message: "상품권 구매가 완료되었습니다. 내 계정에 자동 등록되었습니다.",
    data: { ...toView(card), pin: formatPin(issued.pin), expires_at: card.expires_at },
  };
}

// 실제 입금 승인과 분리한다. 회원 본인의 심사용 가상계좌 주문만 허용한다.
export async function confirmReviewDepositAction(orderNo: string): Promise<ServicePaymentResult> {
  const user = await currentPayer();
  if (!user || !fullReview()) return { ok: false, message: "결제 권한을 확인해 주세요." };
  const result = tx(db => {
    ensureServicePaymentCollections(db);
    const order = db.service_orders.find(o => o.order_no === orderNo && o.user_id === user.id);
    const pay = order && db.payments.find(p => p.id === order.payment_id);
    if (!order || order.status !== "awaiting_deposit" || isOverdue(order) || !isTestDeposit(db, order) ||
        !pay || pay.provider !== "va:mock" || pay.user_id !== user.id || pay.amount !== order.total_amount ||
        pay.status !== "pending" || !order.provider_tx_id?.startsWith("mock_dep_")) {
      return { ok: false, message: "입금 대기 중인 주문과 입금 기한을 확인해 주세요." };
    }
    const r = markOrderDeposited(db, order, { amount: order.total_amount, actorId: user.id, providerTxId: order.provider_tx_id });
    if (r.ok) audit(db, { actorId: user.id, action: "review_deposit_confirmed", targetTable: "service_orders", targetId: order.id });
    return r;
  });
  revalidateAll();
  return result;
}

// --- 이용자 주문 취소 --------------------------------------------------------
export async function cancelMyServiceOrderAction(orderId: string): Promise<ServicePaymentResult> {
  const user = await currentPayer();
  if (!user) return { ok: false, message: "권한이 없습니다." };
  const order0 = snapshot().service_orders.find((o) => o.id === orderId);
  if (!order0 || order0.user_id !== user.id) return { ok: false, message: "주문을 찾을 수 없습니다." };
  if (order0.method === "bank_transfer" && order0.status === "awaiting_deposit" && order0.provider !== "manual") {
    await getVirtualAccountProvider().cancelDepositRequest({ orderNo: order0.order_no, providerTxId: order0.provider_tx_id });
  }
  const r = tx((db) => {
    const o = db.service_orders.find((x) => x.id === orderId)!;
    return cancelOrder(db, o, { reason: "이용자 취소", actorId: user.id });
  });
  revalidateAll();
  return r;
}

// ===========================================================================
// 관리자
// ===========================================================================
export async function adminConfirmDepositAction(orderId: string, amount?: number): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  if (amount !== undefined && (!Number.isSafeInteger(amount) || amount <= 0)) return { ok: false, message: "입금액을 확인하세요." };
  const r = tx((db) => {
    ensureServicePaymentCollections(db);
    const o = db.service_orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: "주문을 찾을 수 없습니다." };
    const res = markOrderDeposited(db, o, { amount: amount ?? o.total_amount, actorId: admin.id, providerTxId: o.provider_tx_id });
    if (res.ok) audit(db, { actorId: admin.id, action: "service_deposit_confirmed", targetTable: "service_orders", targetId: o.id });
    return res;
  });
  revalidateAll();
  return r;
}

export async function adminCancelServiceOrderAction(orderId: string, reason: string): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  const o0 = snapshot().service_orders.find((x) => x.id === orderId);
  if (o0?.method === "bank_transfer" && o0.status === "awaiting_deposit" && o0.provider !== "manual") {
    await getVirtualAccountProvider().cancelDepositRequest({ orderNo: o0.order_no, providerTxId: o0.provider_tx_id });
  }
  const r = tx((db) => {
    const o = db.service_orders.find((x) => x.id === orderId);
    if (!o) return { ok: false, message: "주문을 찾을 수 없습니다." };
    return cancelOrder(db, o, { reason: reason?.trim() || "관리자 취소", actorId: admin.id });
  });
  revalidateAll();
  return r;
}

export async function adminRefundServiceOrderAction(orderId: string, reason: string): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  const o0 = snapshot().service_orders.find((x) => x.id === orderId);
  if (!o0) return { ok: false, message: "주문을 찾을 수 없습니다." };
  if (o0.status === "paid" && o0.method === "gift_card") {
    const provider = getGiftCardProvider();
    for (const u of o0.gift_card_usages) await provider.cancelRedeem({ providerTxId: u.provider_tx_id, amount: u.amount });
  }
  const r = tx((db) => {
    const o = db.service_orders.find((x) => x.id === orderId)!;
    return refundOrder(db, o, { reason: reason?.trim() || "관리자 환불", actorId: admin.id });
  });
  revalidateAll();
  return r;
}

/** 결제한 서비스의 진행 단계와 안내를 저장한다. 회원의 결제 내역에 그대로 보인다. */
export async function adminSetServiceProgressAction(orderId: string, progress: string, note: string): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  if (progress !== "received" && progress !== "working" && progress !== "done") return { ok: false, message: "진행 단계를 선택해 주세요." };
  const saved = tx((db) => {
    ensureServicePaymentCollections(db);
    const o = db.service_orders.find((x) => x.id === orderId && x.status === "paid");
    if (!o) return false;
    o.progress = progress;
    if (progress !== "received") notify(db, o.user_id, `[${o.order_no}] 주문한 서비스 작업을 ${progress === "working" ? "시작했습니다" : "마쳤습니다"}.`, "/creator/service-payment");
    o.progress_note = String(note ?? "").trim().slice(0, 1000) || null;
    o.progress_at = now();
    o.updated_at = now();
    audit(db, { actorId: admin.id, action: "service_order_progress", targetTable: "service_orders", targetId: o.id, after: { progress } });
    return true;
  });
  revalidateAll();
  return saved ? { ok: true, message: "진행 단계를 저장했습니다." } : { ok: false, message: "결제가 완료된 주문만 진행 단계를 바꿀 수 있습니다." };
}

/** 견적 확정 → 계좌이체 입금대기 주문으로 전환 */
export async function adminQuoteServiceOrderAction(orderId: string, amount: number, memo: string): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  const amt = Math.floor(Number(amount));
  if (!Number.isFinite(amt) || amt <= 0 || amt > MAX_ORDER_TOTAL) return { ok: false, message: "견적 금액을 확인하세요." };
  const db0 = snapshot();
  const o0 = db0.service_orders.find((x) => x.id === orderId);
  if (!o0 || o0.status !== "quote_requested") return { ok: false, message: "견적 대기 상태의 주문만 처리할 수 있습니다." };
  const owner = db0.profiles.find((p) => p.id === o0.user_id);
  if (!owner) return { ok: false, message: "회원을 찾을 수 없습니다." };
  const settings = getServicePaymentSettings(db0);
  const va = await ensureVirtualAccount(owner, settings);
  if (!va) return { ok: false, message: "결제 설정에서 입금받을 회사 계좌번호를 먼저 등록해 주세요." };
  const deadline = new Date(Date.now() + settings.deposit_deadline_hours * 3600 * 1000).toISOString();
  const reg = va.provider === "manual" ? { providerTxId: null } : await getVirtualAccountProvider().registerDepositRequest({ orderNo: o0.order_no, amount: amt, accountNo: va.account_no, dueDate: deadline, customerName: owner.name });

  const r = tx((db) => {
    const o = db.service_orders.find((x) => x.id === orderId);
    if (!o || o.status !== "quote_requested") return { ok: false, message: "이미 처리된 견적입니다." };
    const pay = createMirrorPayment(db, {
      userId: o.user_id,
      type: "service_fee",
      amount: amt,
      status: "pending",
      provider: `va:${va.provider}`,
      providerPaymentId: reg.providerTxId,
      metadata: { order_no: o.order_no, order_id: o.id, method: "bank_transfer", quoted: true },
    });
    o.method = "bank_transfer";
    o.total_amount = amt;
    o.status = "awaiting_deposit";
    o.payment_id = pay.id;
    o.provider = va.provider;
    o.provider_tx_id = reg.providerTxId;
    o.virtual_account = { bank_name: va.bank_name, account_no: va.account_no, account_holder: va.account_holder };
    o.depositor_name = displayName(owner);
    o.deposit_deadline = deadline;
    o.cash_receipt = { type: "none", identifier: null };
    o.admin_memo = memo?.trim() || o.admin_memo;
    o.updated_at = now();
    notify(db, o.user_id, `[${o.order_no}] 견적 ${amt.toLocaleString("ko-KR")}원이 확정되었습니다. 기한 안에 입금해 주세요.`, "/creator/service-payment");
    audit(db, { actorId: admin.id, action: "service_quote_confirmed", targetTable: "service_orders", targetId: o.id, after: { amount: amt } });
    return { ok: true, message: "견적이 확정되어 입금 대기 주문으로 전환되었습니다." };
  });
  revalidateAll();
  return r;
}

export async function adminIssueGiftCardsAction(input: { brand: string; amount: number; count: number }): Promise<ServicePaymentResult<{ pin: string; pin_masked: string }[]>> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  const amount = Math.floor(Number(input.amount));
  const count = Math.floor(Number(input.count));
  const settings = getServicePaymentSettings(snapshot());
  if (!GIFT_CARD_BRANDS.some((b) => b.key === input.brand) || !settings.gift_card_brands.includes(input.brand)) {
    return { ok: false, message: "결제 설정에서 사용을 허용한 상품권을 선택하세요." };
  }
  if (!Number.isFinite(amount) || amount < 1000 || amount > 1_000_000) return { ok: false, message: "금액은 1,000원 ~ 1,000,000원 사이로 입력하세요." };
  if (!Number.isFinite(count) || count < 1 || count > 50) return { ok: false, message: "발행 수량은 1~50장입니다." };
  const provider = getGiftCardProvider();
  const issued: Awaited<ReturnType<typeof provider.issue>>[] = [];
  for (let i = 0; i < count; i++) issued.push(await provider.issue({ brand: input.brand, amount, buyerId: null }));
  const out = tx((db) => {
    ensureServicePaymentCollections(db);
    return issued.map((it) => {
      const c: GiftCard = {
        id: genId(),
        brand: input.brand,
        face_value: amount,
        balance: amount,
        pin_hash: hashPin(it.pin),
        pin_masked: maskPin(it.pin),
        owner_id: null,
        status: "active",
        source: "issued",
        purchase_payment_id: null,
        provider: provider.name,
        provider_ref: it.providerRef,
        issued_by: admin.id,
        registered_at: null,
        expires_at: it.expiresAt,
        created_at: now(),
        updated_at: now(),
      };
      db.gift_cards.push(c);
      addGiftCardTx(db, { gift_card_id: c.id, user_id: null, type: "issue", amount, balance_after: amount, order_id: null, provider_tx_id: null });
      return { pin: formatPin(it.pin), pin_masked: c.pin_masked };
    });
  });
  tx((db) => audit(db, { actorId: admin.id, action: "gift_card_issued", after: { brand: input.brand, amount, count } }));
  revalidateAll();
  return { ok: true, message: `${count}장의 상품권이 발행되었습니다. PIN은 이 화면에서만 확인할 수 있습니다.`, data: out };
}

export async function adminVoidGiftCardAction(cardId: string): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  const r = tx((db) => {
    const c = db.gift_cards?.find((g) => g.id === cardId);
    if (!c) return { ok: false, message: "상품권을 찾을 수 없습니다." };
    if (c.status === "void") return { ok: false, message: "이미 사용 중지된 상품권입니다." };
    c.status = "void";
    c.updated_at = now();
    addGiftCardTx(db, { gift_card_id: c.id, user_id: c.owner_id, type: "void", amount: 0, balance_after: c.balance, order_id: null, provider_tx_id: null });
    audit(db, { actorId: admin.id, action: "gift_card_voided", targetTable: "gift_cards", targetId: c.id });
    return { ok: true, message: "상품권 사용이 중지되었습니다." };
  });
  revalidateAll();
  return r;
}

export async function adminRefundGiftCardAction(cardId: string): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  const r = tx((db) => {
    ensureServicePaymentCollections(db);
    return refundGiftCard(db, cardId, admin.id);
  });
  revalidateAll();
  return r;
}

const settingsSchema = z.object({
  bank_transfer_enabled: z.boolean(),
  gift_card_enabled: z.boolean(),
  virtual_account_bank: z.string().trim().min(1, "발급 은행을 입력하세요.").max(30),
  account_holder: z.string().trim().min(1, "예금주를 입력하세요.").max(50),
  deposit_account_no: z.string().trim().regex(/^[\d-]*$/, "계좌번호는 숫자와 -만 입력하세요.").max(40),
  deposit_deadline_hours: z.number().int().min(1).max(720),
  gift_card_brands: z.array(z.string()).min(0),
  gift_card_purchase_amounts: z.array(z.number().int().min(1000).max(1_000_000)).min(1, "구매 금액을 1개 이상 입력하세요.").max(8),
  notice: z.string().trim().max(1000).nullable(),
});

export async function adminSaveServicePaymentSettingsAction(input: ServicePaymentSettings): Promise<ServicePaymentResult> {
  const admin = await currentAdmin();
  if (!admin) return { ok: false, message: "관리자 권한이 필요합니다." };
  const parsed = settingsSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "입력값을 확인하세요." };
  tx((db) => {
    const before = db.settings.service_payment ?? null;
    const updated = { ...parsed.data, gift_card_catalog_version: 2, gift_card_purchase_amounts: Array.from(new Set(parsed.data.gift_card_purchase_amounts)) };
    db.settings.service_payment = updated;
    db.settings.updated_at = now();
    db.settings.updated_by = admin.id;
    audit(db, { actorId: admin.id, action: "service_payment_settings_updated", targetTable: "settings", before, after: db.settings.service_payment });
  });
  revalidateAll();
  return { ok: true, message: "결제 설정이 저장되었습니다." };
}
