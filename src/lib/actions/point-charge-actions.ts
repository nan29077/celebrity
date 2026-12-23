"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "../auth";
import { genId } from "../crypto";
import { getDb, tx } from "../db";
import { getGiftCardProvider } from "../payment/gift-card-provider";
import {
  getPointChargeOptions,
  isPendingBankCharge,
  pendingChargeDetails,
  type PendingCharge,
} from "../payment/point-charge";
import { settlePointCharge } from "../payment/settle";
import { getVirtualAccountProvider } from "../payment/virtual-account-provider";
import type { Database, GiftCard, Payment, Profile } from "../schema";
import { isValidPinFormat, maskPin } from "../service-payment/catalog";
import {
  addGiftCardTx,
  ensureServicePaymentCollections,
  findGiftCardByPin,
  getServicePaymentSettings,
  hashPin,
  isGiftCardUsable,
} from "../service-payment/core";
import { audit, createPayment } from "../services";

const amount = z.number().int().min(1_000).max(100_000_000);
const requestId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const brand = z.string().min(1).max(50);
const inputSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("bank"), amount, requestId }),
  z.object({ method: z.enum(["confirm", "cancel"]), id: z.string().min(1).max(128) }),
  z.object({ method: z.literal("buy"), brand, amount, requestId }),
  z.object({ method: z.literal("pin"), brand, pin: z.string().max(64).regex(/^[A-Za-z0-9 -]+$/).refine(isValidPinFormat) }),
]);
type Input = z.infer<typeof inputSchema>;
type Result = { ok: false; message: string } | { ok: true; pending?: PendingCharge; credited?: number };
const error = (message: string): Result => ({ ok: false, message });
const unavailable = () => error("현재 이 충전 수단을 이용할 수 없습니다.");

/** 같은 구매자의 같은 요청에 대해서는 새 결제나 포인트 적립을 만들지 않는다. */
function replay(db: Database, userId: string, input: Extract<Input, { requestId: string }>): Result | null {
  const payment = db.payments.find((p) => p.user_id === userId && p.payment_type === "point_charge" &&
    p.metadata_json.request_id === input.requestId && p.metadata_json.charge_method);
  if (!payment) return null;
  if (payment.metadata_json.charge_method === input.method && payment.amount === input.amount) {
    if (input.method === "bank" && isPendingBankCharge(payment, userId)) {
      const pending = pendingChargeDetails(payment);
      if (pending) return { ok: true, pending };
    }
    if (input.method === "buy" && payment.metadata_json.brand === input.brand && payment.status === "paid") {
      return { ok: true, credited: payment.amount };
    }
  }
  return error("이미 처리된 요청입니다. 새로 충전을 신청해 주세요.");
}

function cancelBank(db: Database, payment: Payment, reason: "expired" | "cancelled") {
  payment.status = "cancelled";
  payment.metadata_json.cancel_reason = reason;
  payment.metadata_json.cancelled_at = new Date().toISOString();
  audit(db, {
    actorId: payment.user_id, action: "payment_cancelled", targetTable: "payments",
    targetId: payment.id, after: { reason },
  });
}

async function issueBank(db: Database, user: Profile, input: Extract<Input, { method: "bank" }>): Promise<Result> {
  const options = getPointChargeOptions(db, user.id);
  const provider = getVirtualAccountProvider();
  if (!options.bankEnabled || provider.name !== "mock") return unavailable();
  if (options.pending) return { ok: true, pending: options.pending };
  const settings = getServicePaymentSettings(db);
  const dueDate = new Date(Date.now() + settings.deposit_deadline_hours * 3_600_000).toISOString();
  const issued = await provider.issueFixedAccount({
    userId: user.id, customerName: user.name, bankName: settings.virtual_account_bank, holderName: settings.account_holder,
  });
  const orderNo = genId();
  const { providerTxId } = await provider.registerDepositRequest({
    orderNo, accountNo: issued.accountNo, amount: input.amount, dueDate, customerName: user.name,
  });
  if (!providerTxId) return unavailable();

  return tx<Result>((current) => {
    const latest = getPointChargeOptions(current, user.id);
    if (!latest.bankEnabled) return unavailable();
    const previous = replay(current, user.id, input);
    if (previous) return previous;
    if (latest.pending) return { ok: true, pending: latest.pending };
    for (const p of current.payments) {
      if (isPendingBankCharge(p, user.id)) cancelBank(current, p, "expired");
    }
    const payment = createPayment(current, {
      userId: user.id, paymentType: "point_charge", amount: input.amount,
      metadata: {
        charge_method: "bank", request_id: input.requestId, order_no: orderNo,
        bank: issued.bankName, account: issued.accountNo, holder: issued.accountHolder, due_date: dueDate,
      },
    });
    payment.provider = "mock_virtual_account";
    payment.provider_payment_id = providerTxId;
    const pending = pendingChargeDetails(payment);
    if (!pending) throw new Error("가상계좌 발급 정보가 올바르지 않습니다.");
    audit(current, { actorId: user.id, action: "point_deposit_requested", targetTable: "payments", targetId: payment.id });
    return { ok: true, pending };
  });
}

async function finishBank(db: Database, userId: string, input: Extract<Input, { id: string }>): Promise<Result> {
  const provider = getVirtualAccountProvider();
  const open = db.payments.find((p) => p.id === input.id && isPendingBankCharge(p, userId));
  if (!open || provider.name !== "mock") return error("확인할 수 있는 입금 대기 건이 없습니다.");
  if (input.method === "cancel") {
    await provider.cancelDepositRequest({
      orderNo: String(open.metadata_json.order_no), providerTxId: open.provider_payment_id,
    });
  }
  return tx<Result>((current) => {
    const options = getPointChargeOptions(current, userId);
    const payment = current.payments.find((p) => p.id === input.id && isPendingBankCharge(p, userId));
    if (!options.enabled || !payment) return error("이미 처리된 입금 요청입니다.");
    if (!pendingChargeDetails(payment)) {
      cancelBank(current, payment, "expired");
      return error("입금 기한이 지났습니다. 가상계좌를 다시 신청해 주세요.");
    }
    if (input.method === "cancel") {
      cancelBank(current, payment, "cancelled");
      return { ok: true };
    }
    if (!options.bankEnabled || !payment.provider_payment_id || !amount.safeParse(payment.amount).success) return unavailable();
    settlePointCharge(current, payment, userId, payment.provider_payment_id);
    return { ok: true, credited: payment.amount };
  });
}

function pinLimited(db: Database, userId: string) {
  const since = Date.now() - 10 * 60_000;
  return db.audit_logs.filter((l) => l.actor_id === userId && l.action === "gift_card_pin_failed" &&
    Date.parse(l.created_at) > since).length >= 5;
}

function validCard(card: GiftCard | undefined, userId: string, brand: string): card is GiftCard {
  return !!card && card.source === "issued" && !!card.issued_by && card.provider === "mock" && card.brand === brand &&
    (card.owner_id === null || card.owner_id === userId) && isGiftCardUsable(card) &&
    (card.expires_at === null || Date.parse(card.expires_at) > Date.now()) &&
    amount.safeParse(card.balance).success && card.balance <= card.face_value;
}

async function chargeGift(db: Database, userId: string, input: Extract<Input, { brand: string }>): Promise<Result> {
  const provider = getGiftCardProvider();
  if (provider.name !== "mock" || !getPointChargeOptions(db, userId).brands.some((b) => b.key === input.brand)) return unavailable();
  ensureServicePaymentCollections(db);
  const orderNo = genId();
  const limited = () => error("PIN 입력 오류가 반복되었습니다. 10분 후 다시 시도해 주세요.");
  if (input.method === "pin" && pinLimited(db, userId)) return limited();
  const existing = input.method === "pin" ? findGiftCardByPin(db, input.pin) : undefined;
  let credit: number;
  if (input.method === "buy") credit = input.amount;
  else if (validCard(existing, userId, input.brand)) credit = existing.balance;
  else {
    return tx<Result>((current) => {
      if (pinLimited(current, userId)) return limited();
      audit(current, { actorId: userId, action: "gift_card_pin_failed" });
      return error("사용할 수 없는 상품권입니다. 종류와 PIN, 사용 여부를 확인해 주세요.");
    });
  }
  const issued = input.method === "buy" ? await provider.issue({ brand: input.brand, amount: input.amount, buyerId: userId }) : null;
  const redeemed = await provider.redeem({ providerRef: issued?.providerRef ?? existing?.provider_ref ?? null, amount: credit, orderNo });
  if (!redeemed.success || !redeemed.providerTxId) return error("상품권 사용에 실패했습니다.");
  const providerTxId = redeemed.providerTxId;

  // 모의 발행·조회 결과를 다시 검증하고 구매/등록, 전액 사용, 결제 승인, 포인트 적립을 한 번에 반영한다.
  return tx<Result>((current) => {
    if (!getPointChargeOptions(current, userId).brands.some((b) => b.key === input.brand)) return unavailable();
    ensureServicePaymentCollections(current);
    const now = new Date().toISOString();
    let card: GiftCard;
    if (input.method === "buy") {
      const previous = replay(current, userId, input);
      if (previous) return previous;
      if (!issued || findGiftCardByPin(current, issued.pin)) return unavailable();
      card = {
        id: genId(), brand: input.brand, face_value: credit, balance: credit,
        pin_hash: hashPin(issued.pin), pin_masked: maskPin(issued.pin),
        owner_id: userId, status: "active", source: "purchased", purchase_payment_id: null,
        provider: provider.name, provider_ref: issued.providerRef, issued_by: null,
        registered_at: now, expires_at: issued.expiresAt, created_at: now, updated_at: now,
      };
      current.gift_cards.push(card);
    } else {
      if (pinLimited(current, userId)) return limited();
      const found = findGiftCardByPin(current, input.pin);
      if (!validCard(found, userId, input.brand) || found.id !== existing?.id || found.balance !== credit) {
        return error("상품권 상태가 변경되었습니다. 다시 확인해 주세요.");
      }
      card = found;
    }
    const payment = createPayment(current, {
      userId, paymentType: "point_charge", amount: credit,
      metadata: {
        charge_method: input.method, brand: card.brand, gift_card_id: card.id, order_no: orderNo,
        ...(input.method === "buy" && { request_id: input.requestId }),
      },
    });
    payment.provider = "mock_gift_card";
    const entry = { gift_card_id: card.id, user_id: userId, order_id: null };
    if (input.method === "buy") {
      card.purchase_payment_id = payment.id;
      addGiftCardTx(current, { ...entry, type: "purchase", amount: credit, balance_after: credit, provider_tx_id: `mock_${payment.id}` });
      audit(current, { actorId: userId, action: "gift_card_purchased", targetTable: "gift_cards", targetId: card.id, after: { brand: card.brand, amount: credit } });
    } else if (!card.owner_id) {
      card.owner_id = userId;
      card.registered_at = now;
      addGiftCardTx(current, { ...entry, type: "register", amount: credit, balance_after: credit, provider_tx_id: null });
    }
    card.balance = 0;
    card.status = "used";
    card.updated_at = now;
    addGiftCardTx(current, { ...entry, type: "use", amount: -credit, balance_after: 0, provider_tx_id: providerTxId });
    settlePointCharge(current, payment, userId, providerTxId);
    return { ok: true, credited: credit };
  });
}

export async function pointChargeAction(input: Input): Promise<Result> {
  const user = await getCurrentUser();
  if (!user || user.role !== "buyer" || user.status !== "active") return error("구매자 계정으로 로그인해 주세요.");
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return error("충전 금액과 입력 정보를 확인해 주세요.");
  const data = parsed.data;
  const db = getDb();
  if (!getPointChargeOptions(db, user.id).enabled) return unavailable();
  if ("requestId" in data) {
    const previous = replay(db, user.id, data);
    if (previous) return previous;
  }
  let result: Result;
  try {
    if (data.method === "bank") result = await issueBank(db, user, data);
    else if ("brand" in data) result = await chargeGift(db, user.id, data);
    else result = await finishBank(db, user.id, data);
  } catch {
    return error("충전을 완료하지 못했습니다. 내역을 확인하고 다시 시도해 주세요.");
  }
  revalidatePath("/buyer", "layout");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/service-payments");
  return result;
}
