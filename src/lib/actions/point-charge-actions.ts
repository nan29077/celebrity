"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "../auth";
import { getDb, tx } from "../db";
import { applyBuyerGift, cancelBuyerDeposit, prepareBuyerGift, requestBuyerDeposit, type BuyerGiftInput } from "../payment/buyer-checkout";
import {
  getPointChargeOptions,
  isPendingBankCharge,
  pendingChargeDetails,
  type PendingCharge,
} from "../payment/point-charge";
import { settlePointCharge } from "../payment/settle";
import { getVirtualAccountProvider } from "../payment/virtual-account-provider";
import type { Database, Profile } from "../schema";
import { isValidPinFormat } from "../service-payment/catalog";
import { findGiftCardByPin } from "../service-payment/core";
import { audit, createPayment } from "../services";
import { beforeGateway } from "../payment/provider";
import { prepareCheckout, type CheckoutDraft } from "../payment/draft";
import { giftCardBrandLabel } from "../service-payment/catalog";
import { pinLimited } from "../payment/buyer-checkout";
import { usableGift } from "../payment/membership";

const amount = z.number().int().min(1_000).max(100_000_000);
const requestId = z.string().regex(/^[A-Za-z0-9_-]{1,128}$/);
const brand = z.string().min(1).max(50);
const inputSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("bank"), amount, requestId }),
  z.object({ method: z.enum(["confirm", "cancel"]), id: z.string().min(1).max(128) }),
  z.object({ method: z.literal("buy"), brand, amount, requestId }),
  z.object({ method: z.literal("pin"), brand: brand.optional(), pin: z.string().max(64).regex(/^[A-Za-z0-9 -]+$/).refine(isValidPinFormat) }),
]);
type Input = z.infer<typeof inputSchema>;
type Result = { ok: false; message: string } | { ok: true; pending?: PendingCharge; credited?: number; gateway?: CheckoutDraft };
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

async function issueBank(db: Database, user: Profile, input: Extract<Input, { method: "bank" }>): Promise<Result> {
  const options = getPointChargeOptions(db, user.id);
  const provider = getVirtualAccountProvider();
  if (!options.bankEnabled || provider.name !== "mock") return unavailable();
  if (options.pending) return { ok: true, pending: options.pending };
  const issued = await requestBuyerDeposit(db, user, input.amount);
  if (!issued) return unavailable();

  return tx<Result>((current) => {
    const latest = getPointChargeOptions(current, user.id);
    if (!latest.bankEnabled) return unavailable();
    const previous = replay(current, user.id, input);
    if (previous) return previous;
    if (latest.pending) return { ok: true, pending: latest.pending };
    for (const p of current.payments) {
      if (isPendingBankCharge(p, user.id)) cancelBuyerDeposit(current, p, "expired");
    }
    const payment = createPayment(current, {
      userId: user.id, paymentType: "point_charge", amount: input.amount,
      metadata: { ...issued.metadata, request_id: input.requestId },
    });
    payment.provider = "mock_virtual_account";
    payment.provider_payment_id = issued.providerTxId;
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
      cancelBuyerDeposit(current, payment, "expired");
      return error("입금 기한이 지났습니다. 가상계좌를 다시 신청해 주세요.");
    }
    if (input.method === "cancel") {
      cancelBuyerDeposit(current, payment, "cancelled");
      return { ok: true };
    }
    if (!options.bankEnabled || !payment.provider_payment_id || !amount.safeParse(payment.amount).success) return unavailable();
    settlePointCharge(current, payment, userId, payment.provider_payment_id);
    return { ok: true, credited: payment.amount };
  });
}

async function chargeGift(db: Database, userId: string, data: Extract<Input, { method: "buy" | "pin" }>): Promise<Result> {
  let input: BuyerGiftInput;
  if (data.method === "buy") input = data;
  else {
    // 종류를 고르지 않으면 PIN에 등록된 종류를 쓴다. 없는 번호나 사용 중지된 종류도 같은 PIN 오류로 처리한다.
    const { brands } = getPointChargeOptions(db, userId);
    const found = findGiftCardByPin(db, data.pin)?.brand;
    const known = data.brand ?? (brands.some((b) => b.key === found) ? found : brands[0]?.key);
    if (!known) return unavailable();
    input = { ...data, brand: known };
  }
  const redemption = await prepareBuyerGift(db, userId, input);
  if (typeof redemption === "string") return error(redemption);
  return tx<Result>((current) => {
    if (input.method === "buy") {
      const previous = replay(current, userId, input);
      if (previous) return previous;
    }
    const payment = applyBuyerGift(current, userId, input, redemption, "point_charge");
    if (typeof payment === "string") return error(payment);
    settlePointCharge(current, payment, userId, redemption.providerTxId);
    return { ok: true, credited: payment.amount };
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
  if (beforeGateway()) {
    const options = getPointChargeOptions(db, user.id);
    const title = "포인트 충전";
    if (data.method === "bank" && options.bankEnabled) {
      return prepareCheckout(user.id, "charge", { title, amount: data.amount, method: "가상계좌" });
    }
    if (data.method === "buy" && options.brands.some(b => b.key === data.brand)) {
      return prepareCheckout(user.id, "charge", { title, amount: data.amount, method: "상품권", detail: giftCardBrandLabel(data.brand) });
    }
    if (data.method === "pin" && options.brands.length && !pinLimited(db, user.id)) {
      const card = findGiftCardByPin(db, data.pin);
      if (!usableGift(db, card, user.id) || card.balance < 1000 || !options.brands.some(b => b.key === card.brand)) {
        tx(d => audit(d, { actorId: user.id, action: "gift_card_pin_failed" }));
        return error("상품권 번호와 잔액을 확인해 주세요.");
      }
      return prepareCheckout(user.id, "charge", { title, amount: card.balance, method: "상품권", detail: giftCardBrandLabel(card.brand) });
    }
    return unavailable();
  }
  if ("requestId" in data) {
    const previous = replay(db, user.id, data);
    if (previous) return previous;
  }
  let result: Result;
  try {
    if (data.method === "bank") result = await issueBank(db, user, data);
    else if (data.method === "buy" || data.method === "pin") result = await chargeGift(db, user.id, data);
    else result = await finishBank(db, user.id, data);
  } catch {
    return error("충전을 완료하지 못했습니다. 내역을 확인하고 다시 시도해 주세요.");
  }
  revalidatePath("/buyer", "layout");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/service-payments");
  return result;
}
