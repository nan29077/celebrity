"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "../auth";
import { genId } from "../crypto";
import { getDb, tx } from "../db";
import { pinLimited } from "../payment/buyer-checkout";
import { getGiftCardProvider } from "../payment/gift-card-provider";
import { getMembershipOptions, giftView, membershipDeposit, spendGifts, usableGift, type GiftUsage, type GiftView } from "../payment/membership";
import { settleMembership } from "../payment/settle";
import { getVirtualAccountProvider } from "../payment/virtual-account-provider";
import type { Database, Profile } from "../schema";
import { isValidPinFormat, maskPin } from "../service-payment/catalog";
import { addGiftCardTx, ensureServicePaymentCollections, findGiftCardByPin, getServicePaymentSettings, hashPin } from "../service-payment/core";
import { audit } from "../services";
import { beforeGateway } from "../payment/provider";
import { prepareCheckout, type CheckoutDraft } from "../payment/draft";
import { PAYMENT_TYPE_LABELS } from "../labels";
import { giftCardBrandLabel } from "../service-payment/catalog";

const paymentId = z.string().min(1).max(128);
const pin = z.string().max(64).refine(isValidPinFormat);
const inputSchema = z.discriminatedUnion("method", [
  z.object({ method: z.enum(["bank", "confirm", "cancel"]), paymentId }),
  z.object({ method: z.literal("buy"), paymentId, brand: z.string().min(1).max(50) }),
  z.object({ method: z.literal("check"), paymentId, pin }),
  z.object({ method: z.literal("pins"), paymentId, pins: z.array(pin).min(1).max(20) }),
]);
type Input = z.infer<typeof inputSchema>;
type Result = { ok: boolean; message: string; gift?: GiftView; gateway?: CheckoutDraft };

const fail = (message: string): Result => ({ ok: false, message });
const closed = () => fail("이미 처리되었거나 지금은 이용할 수 없는 결제입니다.");
const done: Result = { ok: true, message: "결제가 완료되었습니다." };

/** 본인의 결제 대기 건과 지금 쓸 수 있는 결제 수단 */
function openPayment(db: Database, user: Profile, id: string) {
  const payment = db.payments.find((p) => p.id === id && p.user_id === user.id && p.status === "pending");
  return payment ? { payment, options: getMembershipOptions(db, payment) } : null;
}

async function bankStep(user: Profile, method: "bank" | "confirm" | "cancel", id: string): Promise<Result> {
  const db = getDb();
  const open = openPayment(db, user, id);
  if (!open?.options.bankEnabled) return closed();
  const provider = getVirtualAccountProvider();
  if (method !== "bank") {
    const deposit = membershipDeposit(open.payment);
    if (!deposit) return fail("입금 기한이 지났습니다. 가상계좌를 다시 발급해 주세요.");
    if (method === "cancel") await provider.cancelDepositRequest({ orderNo: deposit.orderNo, providerTxId: deposit.txId });
    return tx((current) => {
      const latest = openPayment(current, user, id);
      if (!latest?.options.bankEnabled || membershipDeposit(latest.payment)?.orderNo !== deposit.orderNo) return closed();
      if (method === "cancel") {
        delete latest.payment.metadata_json.deposit;
        return { ok: true, message: "가상계좌 발급을 취소했습니다." };
      }
      settleMembership(current, latest.payment, "mock_virtual_account", deposit.txId ?? deposit.orderNo);
      return done;
    });
  }
  if (membershipDeposit(open.payment)) return { ok: true, message: "이미 발급된 가상계좌가 있습니다." };
  const settings = getServicePaymentSettings(db);
  const dueDate = new Date(Date.now() + settings.deposit_deadline_hours * 3_600_000).toISOString();
  const issued = await provider.issueFixedAccount({ userId: user.id, customerName: user.name, bankName: settings.virtual_account_bank, holderName: settings.account_holder });
  const orderNo = genId();
  const { providerTxId } = await provider.registerDepositRequest({ orderNo, accountNo: issued.accountNo, amount: open.payment.amount, dueDate, customerName: user.name });
  return tx((current) => {
    const latest = openPayment(current, user, id);
    if (!latest?.options.bankEnabled) return closed();
    if (!membershipDeposit(latest.payment)) {
      latest.payment.metadata_json.deposit = { orderNo, txId: providerTxId, bank: issued.bankName, account: issued.accountNo, holder: issued.accountHolder, dueDate };
    }
    return { ok: true, message: "가상계좌를 발급했습니다." };
  });
}

function badPin(user: Profile): Result {
  return tx((db) => {
    if (pinLimited(db, user.id)) return fail("PIN 입력 오류가 반복되었습니다. 10분 후 다시 시도해 주세요.");
    audit(db, { actorId: user.id, action: "gift_card_pin_failed" });
    return fail("사용할 수 없는 상품권입니다. PIN과 사용 여부를 확인해 주세요.");
  });
}

/** 여러 PIN을 입력한 순서대로 결제 금액만큼 쓴다. 쓸 수 없는 PIN이 있으면 "invalid" */
function planGifts(db: Database, user: Profile, pins: string[], total: number): GiftUsage[] | "invalid" | number {
  const plan: GiftUsage[] = [];
  let left = total;
  for (const hash of new Set(pins.map(hashPin))) {
    const card = db.gift_cards.find((c) => c.pin_hash === hash);
    if (!usableGift(db, card, user.id)) return "invalid";
    const amount = Math.min(card.balance, left);
    if (amount > 0) plan.push({ cardId: card.id, amount });
    left -= amount;
  }
  return left > 0 ? left : plan;
}

async function payByGift(user: Profile, input: Extract<Input, { method: "buy" | "pins" | "check" }>): Promise<Result> {
  const db = getDb();
  ensureServicePaymentCollections(db);
  const open = openPayment(db, user, input.paymentId);
  if (!open?.options.brands.length) return closed();
  const total = open.payment.amount;
  const provider = getGiftCardProvider();

  if (input.method === "buy") {
    if (!open.options.brands.some((b) => b.key === input.brand)) return closed();
    const issued = await provider.issue({ brand: input.brand, amount: total, buyerId: user.id });
    const redeemed = await provider.redeem({ providerRef: issued.providerRef, amount: total, orderNo: open.payment.id });
    if (!redeemed.success || !redeemed.providerTxId) return fail("상품권 사용에 실패했습니다.");
    const txId = redeemed.providerTxId;
    return tx((current) => {
      ensureServicePaymentCollections(current);
      const latest = openPayment(current, user, input.paymentId);
      if (!latest?.options.brands.some((b) => b.key === input.brand) || latest.payment.amount !== total) return closed();
      const now = new Date().toISOString();
      const card = {
        id: genId(), brand: input.brand, face_value: total, balance: total, pin_hash: hashPin(issued.pin), pin_masked: maskPin(issued.pin),
        owner_id: user.id, status: "active" as const, source: "purchased" as const, purchase_payment_id: latest.payment.id,
        provider: provider.name, provider_ref: issued.providerRef, issued_by: null,
        registered_at: now, expires_at: issued.expiresAt, created_at: now, updated_at: now,
      };
      current.gift_cards.push(card);
      addGiftCardTx(current, { gift_card_id: card.id, user_id: user.id, type: "purchase", amount: total, balance_after: total, order_id: null, provider_tx_id: `mock_${latest.payment.id}` });
      audit(current, { actorId: user.id, action: "gift_card_purchased", targetTable: "gift_cards", targetId: card.id, after: { brand: card.brand, amount: total } });
      spendGifts(current, latest.payment, [{ cardId: card.id, amount: total }], txId);
      settleMembership(current, latest.payment, "mock_gift_card", txId);
      return done;
    });
  }

  if (pinLimited(db, user.id)) return fail("PIN 입력 오류가 반복되었습니다. 10분 후 다시 시도해 주세요.");
  if (input.method === "check") {
    const card = findGiftCardByPin(db, input.pin);
    return usableGift(db, card, user.id) ? { ok: true, message: "상품권을 추가했습니다.", gift: giftView(card) } : badPin(user);
  }
  const plan = planGifts(db, user, input.pins, total);
  if (plan === "invalid") return badPin(user);
  if (typeof plan === "number") return fail(`상품권 금액이 ${plan.toLocaleString("ko-KR")}원 부족합니다.`);
  const redeemed: { amount: number; providerTxId: string | null }[] = [];
  const undo = async () => { for (const r of redeemed) await provider.cancelRedeem(r); };
  for (const { cardId, amount } of plan) {
    const card = db.gift_cards.find((c) => c.id === cardId)!;
    const r = await provider.redeem({ providerRef: card.provider_ref, amount, orderNo: open.payment.id });
    if (!r.success) {
      await undo();
      return fail("상품권 사용에 실패했습니다.");
    }
    redeemed.push({ amount, providerTxId: r.providerTxId });
  }
  const txId = redeemed.map((r) => r.providerTxId).filter(Boolean).join(",");
  const result = tx((current) => {
    ensureServicePaymentCollections(current);
    const latest = openPayment(current, user, input.paymentId);
    // 확인하는 사이 상품권이나 결제가 바뀌었으면 차감하지 않는다.
    if (!latest?.options.brands.length || JSON.stringify(planGifts(current, user, input.pins, latest.payment.amount)) !== JSON.stringify(plan)) return closed();
    spendGifts(current, latest.payment, plan, txId);
    settleMembership(current, latest.payment, "mock_gift_card", txId);
    return done;
  });
  if (!result.ok) await undo();
  return result;
}

/** 본인의 결제 대기 건만 처리한다. 결제별 자격은 getMembershipOptions에서 확인한다. */
export async function membershipPaymentAction(input: Input): Promise<Result> {
  const user = await getCurrentUser();
  if (!user || user.role === "advertiser") return fail("로그인 후 이용해 주세요.");
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return fail("입력한 결제 정보를 확인해 주세요.");
  const data = parsed.data;
  if (beforeGateway() && data.method !== "check") {
    const db = getDb();
    const open = openPayment(db, user, data.paymentId);
    if (!open) return closed();
    const { payment, options } = open;
    const title = String(payment.metadata_json.product_name || PAYMENT_TYPE_LABELS[payment.payment_type]);
    const amount = payment.amount;
    if (data.method === "bank" && options.bankEnabled) {
      return prepareCheckout(user.id, payment.id, { title, amount, method: "가상계좌" });
    }
    if (data.method === "buy" && options.brands.some(b => b.key === data.brand)) {
      return prepareCheckout(user.id, payment.id, { title, amount, method: "상품권", detail: giftCardBrandLabel(data.brand) });
    }
    if (data.method === "pins" && options.brands.length && !pinLimited(db, user.id)) {
      const plan = planGifts(db, user, data.pins, amount);
      if (plan === "invalid") return badPin(user);
      if (typeof plan === "number") return fail("상품권 잔액을 확인해 주세요.");
      return prepareCheckout(user.id, payment.id, { title, amount, method: "상품권", detail: `보유 상품권 ${plan.length}장` });
    }
    return closed();
  }
  let result: Result;
  try {
    result = "brand" in data || "pin" in data || "pins" in data
      ? await payByGift(user, data)
      : await bankStep(user, data.method, data.paymentId);
  } catch {
    return fail("결제를 완료하지 못했습니다. 다시 시도해 주세요.");
  }
  if (result.ok && data.method !== "check") revalidatePath("/", "layout");
  return result;
}
