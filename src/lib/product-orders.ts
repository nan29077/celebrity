import { creatorCommission, isSellable, shippingFee } from "./commerce";
import { genId } from "./crypto";
import { addBuyerPointTx, addWalletTx, audit, cancelWalletTx, ensureBuyerWallet, makeWalletTxAvailable, notify } from "./services";
import { displayName, type Database, type OrderStatus, type Payment, type ProductOrder, type Profile } from "./schema";
import { sellerOpen } from "./market-purchase";
import { addGiftCardTx } from "./service-payment/core";

// ===========================================================================
// 라이브 상품 주문 규칙. 모두 tx() 안에서 호출한다.
//   포인트 또는 직접 결제 -> 발송 -> 배송완료(크리에이터 수수료 지급 가능)
//   취소하면 원래 수단으로 환불하고 재고 복원과 수수료 취소를 함께 처리한다.
// ===========================================================================

const now = () => new Date().toISOString();

export interface OrderInput {
  /** 라이브 방송 구매. 쇼츠에서 샀으면 빈 문자열 */
  broadcastId: string;
  /** 쇼츠 커머스 구매 */
  shortsLinkId?: string;
  productId: string;
  quantity: number;
  options: string[];
  /** 화면에서 확인한 결제 금액. 그사이 가격이 바뀌면 결제하지 않는다. */
  total: number;
  /** 같은 주문을 두 번 보내도 한 번만 처리하기 위한 값 */
  requestId: string;
  name: string;
  phone: string;
  zipcode: string;
  address: string;
  memo: string;
}

function nextOrderNo(db: Database): string {
  const day = new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replaceAll("-", "");
  const count = db.product_orders.filter((o) => o.order_no.startsWith(`${day}-`)).length;
  return `${day}-${String(count + 1).padStart(7, "0")}`;
}

/** 쇼츠 상품 페이지를 운영할 수 있는 크리에이터인지 */
export function activeSeller(db: Database, creatorId: string): boolean {
  const creator = db.profiles.find((p) => p.id === creatorId);
  return creator?.role === "creator" && creator.status === "active" && creator.is_partner === true;
}

export function validateLiveOrder(db: Database, input: OrderInput) {
  const broadcast = input.shortsLinkId ? null : db.live_broadcasts?.find((b) => b.id === input.broadcastId) ?? null;
  const link = input.shortsLinkId ? db.creator_shorts_links.find((l) => l.id === input.shortsLinkId) ?? null : null;
  if (!link && (broadcast?.status !== "live" || !sellerOpen(db, broadcast.creator_id))) return "방송 중에만 구매할 수 있습니다.";
  if (link && !activeSeller(db, link.creator_id)) return "지금은 구매할 수 없는 상품입니다.";
  const source = link
    ? { creatorId: link.creator_id, productIds: link.linked_product_ids, name: "쇼츠" }
    : { creatorId: broadcast!.creator_id, productIds: broadcast!.products, name: "라이브" };
  const product = db.products.find((p) => p.id === input.productId);
  if (!product || !source.productIds.includes(product.id) || !isSellable(product)) return "지금은 구매할 수 없는 상품입니다.";
  if (product.stock < input.quantity) return product.stock > 0 ? `재고가 ${product.stock}개 남았습니다.` : "품절된 상품입니다.";
  if (product.options.length !== input.options.length || product.options.some((option, i) => !option.values.includes(input.options[i]))) return "옵션을 선택해 주세요.";

  const amount = product.price * input.quantity;
  const shipping = shippingFee(product, amount);
  const total = amount + shipping;
  if (total !== input.total) return "상품 금액이 바뀌었습니다. 창을 닫고 다시 확인해 주세요.";
  return { broadcast, link, source, product, amount, shipping, total };
}

/** 주문에 성공하면 null, 실패하면 이유. 직접 결제라면 결제 승인도 같은 트랜잭션에서 처리한다. */
export function placeOrder(db: Database, buyer: Profile, input: OrderInput, payment?: Payment): string | null {
  if (db.product_orders.some((o) => o.buyer_id === buyer.id && o.request_id === input.requestId)) return "이미 처리한 주문입니다.";
  const checked = validateLiveOrder(db, input);
  if (typeof checked === "string") return checked;
  const { broadcast, link, source, product, amount, shipping, total } = checked;
  const id = genId();
  const commission = creatorCommission({ ...product, price: amount });
  if (payment) {
    if (payment.payment_type !== "live_product" || payment.status !== "pending" || !payment.provider_payment_id ||
        payment.user_id !== buyer.id || payment.amount !== total || payment.metadata_json.request_id !== input.requestId) {
      throw new Error("주문과 결제 정보가 일치하지 않습니다.");
    }
    payment.status = "paid";
    payment.paid_at = now();
    payment.metadata_json.product_order_id = id;
    delete payment.metadata_json.order_input;
    audit(db, { actorId: buyer.id, action: "payment_paid", targetTable: "payments", targetId: payment.id, after: { total, order: id } });
  } else {
    const balance = ensureBuyerWallet(db, buyer.id).point_balance;
    if (balance < total) return `포인트가 부족합니다. (보유 ${balance.toLocaleString("ko-KR")}P / 필요 ${total.toLocaleString("ko-KR")}P)`;
    addBuyerPointTx(db, { buyerId: buyer.id, type: "spend", amount: -total, memo: `상품 구매: ${product.name}` });
  }
  product.stock -= input.quantity;
  const reward = commission > 0 ? addWalletTx(db, {
    userId: source.creatorId, type: "product_commission", amount: commission, status: "pending",
    relatedTable: "product_orders", relatedId: id, memo: `${source.name} 상품 판매 수수료: ${product.name}`,
  }) : null;
  const order: ProductOrder = {
    id,
    order_no: nextOrderNo(db),
    product_id: product.id,
    product_name: product.name,
    product_image: broadcast?.id.startsWith("live-demo-") && !broadcast.youtube_url && broadcast.thumbnail_url
      ? broadcast.thumbnail_url : product.main_image_url,
    creator_id: source.creatorId,
    creator_name: displayName(db.profiles.find((p) => p.id === source.creatorId)) || broadcast?.creator_name || "크리에이터",
    shorts_link_id: link?.id ?? null,
    broadcast_id: broadcast?.id,
    buyer_id: buyer.id,
    request_id: input.requestId,
    payment_id: payment?.id,
    wallet_tx_id: reward?.id ?? null,
    option: product.options.map((option, i) => `${option.name}: ${input.options[i]}`).join(" / "),
    quantity: input.quantity,
    unit_price: product.price,
    amount,
    shipping_fee: shipping,
    commission_rate: product.commission_rate,
    creator_commission: commission,
    buyer_name: input.name,
    buyer_phone: input.phone,
    zipcode: input.zipcode,
    address: input.address,
    delivery_memo: input.memo,
    status: "paid",
    courier: null,
    tracking_no: null,
    cafe24_order_no: null,
    ordered_at: now(),
    shipped_at: null,
    updated_at: now(),
  };
  db.product_orders.push(order);
  if (commission > 0) notify(db, source.creatorId, `[${product.name}] 상품이 팔렸습니다. 배송이 끝나면 수수료 ${commission.toLocaleString("ko-KR")}원을 출금할 수 있습니다.`, "/creator/wallet");
  audit(db, { actorId: buyer.id, action: "order_create", targetTable: "product_orders", targetId: id, after: { total } });
  return null;
}

function refundLiveOrder(db: Database, order: ProductOrder, actorId: string) {
  if (!order.buyer_id) return;
  const amount = order.amount + (order.shipping_fee ?? 0);
  if (!order.payment_id) {
    addBuyerPointTx(db, { buyerId: order.buyer_id, type: "refund", amount, memo: `상품 주문 취소: ${order.product_name}` });
    return;
  }
  const payment = db.payments.find(p => p.id === order.payment_id);
  if (!payment || payment.status !== "paid" || payment.payment_type !== "live_product" ||
      payment.user_id !== order.buyer_id || payment.amount !== amount || payment.metadata_json.product_order_id !== order.id) {
    throw new Error("원래 결제 내역을 확인할 수 없습니다.");
  }
  if (payment.provider === "mock_gift_card") {
    const card = db.gift_cards.find(g => g.id === payment.metadata_json.gift_card_id && g.owner_id === order.buyer_id);
    if (!card || card.balance + amount > card.face_value) throw new Error("상품권 환불 금액을 확인해 주세요.");
    const entry = { gift_card_id: card.id, user_id: order.buyer_id, order_id: order.id, provider_tx_id: payment.provider_payment_id };
    card.balance += amount;
    card.updated_at = now();
    addGiftCardTx(db, { ...entry, type: "refund", amount, balance_after: card.balance });
    if (card.purchase_payment_id === payment.id) {
      // 주문과 함께 구매한 모의 상품권은 구매까지 취소한다.
      card.status = "void";
      card.balance = 0;
      addGiftCardTx(db, { ...entry, type: "void", amount: -amount, balance_after: 0 });
    } else if (card.status === "used") {
      card.status = card.expires_at && Date.parse(card.expires_at) <= Date.now() ? "expired" : "active";
    }
  } else if (payment.provider !== "mock_virtual_account") {
    throw new Error("해당 결제 수단으로 환불할 수 없습니다.");
  }
  payment.status = "refunded";
  payment.metadata_json.refunded_at = now();
  audit(db, { actorId, action: "payment_refunded", targetTable: "payments", targetId: payment.id, after: { amount } });
}

/** 주문 상태를 바꾸고 결제, 재고, 수수료를 함께 정리한다. 끝난 주문은 되돌리지 않는다. */
export function changeOrderStatus(db: Database, order: ProductOrder, status: OrderStatus, actorId: string): boolean {
  if (order.status === status || order.status === "delivered" || order.status === "cancelled") return false;
  audit(db, { actorId, action: "order_status", targetTable: "product_orders", targetId: order.id, before: { status: order.status }, after: { status } });
  order.status = status;
  order.updated_at = now();
  const result = { shipped: "발송되었습니다", delivered: "배송이 완료되었습니다", cancelled: "주문이 취소되고 환불되었습니다" }[status as string];
  if (result && actorId !== order.buyer_id) notify(db, order.buyer_id, `[${order.product_name}] ${result}.`, "/buyer/orders");
  if (order.creator_commission > 0 && (status === "delivered" || status === "cancelled")) {
    notify(db, order.creator_id, `[${order.product_name}] ${status === "delivered" ? "배송이 끝나 판매 수수료를 출금할 수 있습니다" : "주문이 취소되어 판매 수수료도 취소되었습니다"}.`, "/creator/wallet");
  }
  if (status === "delivered") {
    order.shipped_at ??= now();
    if (order.wallet_tx_id) makeWalletTxAvailable(db, order.wallet_tx_id);
  }
  if (status === "cancelled") {
    if (order.wallet_tx_id) cancelWalletTx(db, order.wallet_tx_id);
    // 샘플 주문에는 구매자 계정이 없다.
    if (order.buyer_id) {
      refundLiveOrder(db, order, actorId);
      const product = db.products.find((p) => p.id === order.product_id);
      if (product) product.stock += order.quantity;
    }
  }
  return true;
}
