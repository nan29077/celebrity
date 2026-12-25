"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/form";
import { getCurrentUser, requireBuyer } from "../auth";
import { getDb, tx } from "../db";
import { applyBuyerGift, cancelBuyerDeposit, prepareBuyerGift, requestBuyerDeposit, type BuyerGiftInput } from "../payment/buyer-checkout";
import { getPointChargeOptions, pendingChargeDetails, type PendingCharge } from "../payment/point-charge";
import { getVirtualAccountProvider } from "../payment/virtual-account-provider";
import { beforeGateway, pgReview } from "../payment/provider";
import { prepareCheckout, type CheckoutDraft } from "../payment/draft";
import { giftCardBrandLabel } from "../service-payment/catalog";
import { findGiftCardByPin } from "../service-payment/core";
import { usableGift } from "../payment/membership";
import { pinLimited } from "../payment/buyer-checkout";
import { changeOrderStatus, placeOrder, validateLiveOrder, type OrderInput } from "../product-orders";
import type { Database, Payment, Profile } from "../schema";
import { isValidPinFormat } from "../service-payment/catalog";
import { audit, createPayment } from "../services";

export type LiveOrderState = { ok: boolean; message: string; pending?: PendingCharge; cancelled?: boolean; gateway?: CheckoutDraft };
const error = (message: string): LiveOrderState => ({ ok: false, message });
const done = (): LiveOrderState => ({ ok: true, message: "주문을 마쳤습니다." });
const unavailable = () => error("현재 이 결제 수단을 이용할 수 없습니다.");
const methods = z.enum(["points", "bank", "buy", "pin"]);
type Method = z.infer<typeof methods>;

const schema = z.object({
  broadcastId: z.string().default(""),
  shortsLinkId: z.string().optional(),
  productId: z.string(),
  requestId: z.string().regex(/^[A-Za-z0-9_-]{16,64}$/),
  options: z.array(z.string()),
  quantity: z.coerce.number().int().min(1, "수량을 확인하세요.").max(99, "한 번에 99개까지 구매할 수 있습니다."),
  total: z.coerce.number().int().positive("주문 금액을 확인해 주세요."),
  name: z.string().trim().min(1, "받는 분 이름을 입력하세요.").max(40, "받는 분 이름을 확인하세요."),
  phone: z.string().trim().regex(/^[\d-]{9,14}$/, "연락처는 숫자와 -로 입력하세요."),
  zipcode: z.string().trim().regex(/^\d{5}$/, "우편번호 5자리를 입력하세요."),
  address: z.string().trim().min(5, "주소를 입력하세요.").max(200, "주소는 200자 이하로 입력하세요."),
  memo: z.string().trim().max(100, "배송 메모는 100자 이하로 입력하세요."),
});

function isLiveDeposit(p: Payment, buyerId: string) {
  return p.user_id === buyerId && p.payment_type === "live_product" &&
    p.provider === "mock_virtual_account" && p.metadata_json.charge_method === "bank";
}

/** 결제 수단이 달라도 구매자별 요청 한 건에는 주문 한 건만 허용한다. */
function checkRequest(db: Database, user: Profile, input: OrderInput, method: Method): LiveOrderState | null {
  const buyer = db.profiles.find(p => p.id === user.id);
  if (buyer?.role !== "buyer" || buyer.status !== "active") return error("구매자 계정으로 로그인해 주세요.");
  const order = db.product_orders.find(o => o.buyer_id === user.id && o.request_id === input.requestId);
  if (order) {
    return order.status !== "cancelled" && order.product_id === input.productId && (order.broadcast_id ?? "") === input.broadcastId &&
      (order.shorts_link_id ?? undefined) === input.shortsLinkId &&
      order.quantity === input.quantity && order.amount + (order.shipping_fee ?? 0) === input.total
      ? done() : error("이미 처리된 주문입니다. 다시 주문해 주세요.");
  }
  const deposit = db.payments.find(p => isLiveDeposit(p, user.id) && p.metadata_json.request_id === input.requestId);
  if (deposit) {
    const pending = pendingChargeDetails(deposit);
    if (method === "bank" && pending && deposit.status === "pending" && getPointChargeOptions(db, user.id).enabled &&
        JSON.stringify(deposit.metadata_json.order_input) === JSON.stringify(input)) {
      return { ok: true, message: "입금 대기 중입니다.", pending };
    }
    return error("이미 신청한 주문입니다. 상품 주문 내역에서 확인해 주세요.");
  }
  const result = validateLiveOrder(db, input);
  return typeof result === "string" ? error(result) : null;
}

async function requestBank(db: Database, user: Profile, input: OrderInput): Promise<LiveOrderState> {
  const issued = await requestBuyerDeposit(db, user, input.total);
  if (!issued) return unavailable();
  return tx((current) => {
    if (!getPointChargeOptions(current, user.id).bankEnabled) return unavailable();
    const previous = checkRequest(current, user, input, "bank");
    if (previous) return previous;
    for (const p of current.payments) {
      if (isLiveDeposit(p, user.id) && p.status === "pending" && !pendingChargeDetails(p)) {
        cancelBuyerDeposit(current, p, "expired");
      }
    }
    const payment = createPayment(current, {
      userId: user.id, paymentType: "live_product", amount: input.total,
      metadata: { ...issued.metadata, request_id: input.requestId, order_input: input },
    });
    payment.provider = "mock_virtual_account";
    payment.provider_payment_id = issued.providerTxId;
    const pending = pendingChargeDetails(payment);
    if (!pending) throw new Error("가상계좌 발급 실패");
    audit(current, { actorId: user.id, action: "live_deposit_requested", targetTable: "payments", targetId: payment.id });
    return { ok: true, message: "테스트 가상계좌를 발급했습니다.", pending };
  });
}

async function finishBank(user: Profile, paymentId: string, cancel: boolean): Promise<LiveOrderState> {
  const db = getDb();
  const provider = getVirtualAccountProvider();
  if (!getPointChargeOptions(db, user.id).enabled || provider.name !== "mock") return unavailable();
  const open = db.payments.find(p => p.id === paymentId && isLiveDeposit(p, user.id));
  if (!open) return error("입금 요청을 찾을 수 없습니다.");
  if (cancel && open.status === "pending") {
    await provider.cancelDepositRequest({ orderNo: String(open.metadata_json.order_no), providerTxId: open.provider_payment_id });
  }
  return tx((current) => {
    const options = getPointChargeOptions(current, user.id);
    const payment = current.payments.find(p => p.id === paymentId && isLiveDeposit(p, user.id));
    if (!options.enabled || !payment) return unavailable();
    if (!cancel && payment.status === "paid") return done();
    if (payment.status !== "pending") return error("이미 처리된 입금 요청입니다.");
    if (cancel) {
      cancelBuyerDeposit(current, payment, "cancelled");
      return { ok: true, cancelled: true, message: "입금 요청을 취소했습니다." };
    }
    const pending = pendingChargeDetails(payment);
    if (!pending) {
      cancelBuyerDeposit(current, payment, "expired");
      return error("입금 기한이 지났습니다. 다시 주문해 주세요.");
    }
    if (!options.bankEnabled || !payment.provider_payment_id) return { ...unavailable(), pending };
    // 구매창에서 다시 보내는 금액·주소 대신 계좌를 발급할 때 검증한 주문을 사용한다.
    const parsed = schema.safeParse(payment.metadata_json.order_input);
    if (!parsed.success || parsed.data.total !== payment.amount || parsed.data.requestId !== payment.metadata_json.request_id) {
      cancelBuyerDeposit(current, payment, "invalid");
      return error("주문 정보를 확인할 수 없습니다. 다시 주문해 주세요.");
    }
    const reason = placeOrder(current, user, parsed.data, payment);
    if (reason) {
      cancelBuyerDeposit(current, payment, "unavailable");
      return error(reason + " 입금 요청이 취소되었습니다.");
    }
    return done();
  });
}

async function submitOrder(user: Profile, fd: FormData): Promise<LiveOrderState> {
  const method = fd.get("method") ?? "points";
  if (beforeGateway() && (method === "confirm" || method === "cancel")) return unavailable();
  if (method === "confirm" || method === "cancel") return finishBank(user, String(fd.get("paymentId")), method === "cancel");
  if (!methods.safeParse(method).success) return unavailable();
  const parsed = schema.safeParse({ ...Object.fromEntries(fd), options: fd.getAll("option").map(String) });
  if (!parsed.success) return error(parsed.error.issues[0].message);
  const input = parsed.data;
  if (method === "points") {
    if (pgReview()) return unavailable();
    return tx((db) => {
      const previous = checkRequest(db, user, input, "points");
      if (previous) return previous;
      const reason = placeOrder(db, user, input);
      return reason ? error(reason) : done();
    });
  }
  const db = getDb();
  const previous = checkRequest(db, user, input, method as Method);
  if (previous) return previous;
  if (beforeGateway()) {
    const order = validateLiveOrder(db, input);
    if (typeof order === "string") return error(order);
    const options = getPointChargeOptions(db, user.id);
    const title = `${order.product.name} × ${input.quantity}`;
    const key = "product:" + input.productId;
    if (method === "bank" && options.bankEnabled) {
      return prepareCheckout(user.id, key, { title, amount: order.total, method: "가상계좌" });
    }
    const brand = String(fd.get("brand") || "");
    if (!options.brands.some(b => b.key === brand)) return unavailable();
    if (method === "pin") {
      if (pinLimited(db, user.id)) return error("잠시 후 다시 시도해 주세요.");
      const card = findGiftCardByPin(db, String(fd.get("pin") || ""));
      if (!usableGift(db, card, user.id) || card.brand !== brand || card.balance < order.total) {
        tx(d => audit(d, { actorId: user.id, action: "gift_card_pin_failed" }));
        return error("상품권 번호와 잔액을 확인해 주세요.");
      }
    }
    return prepareCheckout(user.id, key, { title, amount: order.total, method: "상품권", detail: giftCardBrandLabel(brand) });
  }
  if (method === "bank") return requestBank(db, user, input);
  const brand = String(fd.get("brand") ?? "");
  const pin = String(fd.get("pin") ?? "");
  if (method === "pin" && (!/^[A-Za-z0-9 -]{1,64}$/.test(pin) || !isValidPinFormat(pin))) {
    return error("테스트 상품권 PIN 16자리를 확인해 주세요.");
  }
  const gift: BuyerGiftInput = {
    ...(method === "pin" ? { method, pin } : { method: "buy" }),
    brand, amount: input.total, requestId: input.requestId,
  };
  const redemption = await prepareBuyerGift(db, user.id, gift);
  if (typeof redemption === "string") return error(redemption);
  return tx((current) => {
    const previous = checkRequest(current, user, input, gift.method);
    if (previous) return previous;
    const payment = applyBuyerGift(current, user.id, gift, redemption, "live_product");
    if (typeof payment === "string") return error(payment);
    const reason = placeOrder(current, user, input, payment);
    if (reason) throw new Error(reason); // 상품권 차감도 함께 롤백한다.
    return done();
  });
}

function refreshOrders() {
  revalidatePath("/buyer", "layout");
  revalidatePath("/admin/products", "layout");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/service-payments");
  revalidatePath("/creator/live-commerce");
  revalidatePath("/live/[broadcastId]", "page");
  revalidatePath("/shop/[linkId]", "page");
}

export async function buyLiveProductAction(_prev: ActionState, fd: FormData): Promise<LiveOrderState> {
  const user = await getCurrentUser();
  if (user?.role !== "buyer" || user.status !== "active") return error("구매자 계정으로 로그인해 주세요.");
  let result: LiveOrderState;
  try {
    result = await submitOrder(user, fd);
  } catch {
    return error("결제를 완료하지 못했습니다. 상품 주문 내역을 확인한 뒤 다시 시도해 주세요.");
  }
  refreshOrders();
  return result;
}

/** 구매자: 발송 전에는 취소하고, 발송된 뒤에는 받았다고 확인한다. */
export async function updateMyOrderAction(fd: FormData): Promise<void> {
  const user = await requireBuyer();
  const cancel = fd.get("status") === "cancelled";
  tx((db) => {
    const order = db.product_orders.find((o) => o.id === fd.get("order_id") && o.buyer_id === user.id);
    if (order?.status === (cancel ? "paid" : "shipped")) changeOrderStatus(db, order, cancel ? "cancelled" : "delivered", user.id);
  });
  refreshOrders();
}
