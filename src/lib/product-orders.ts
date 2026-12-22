import { creatorCommission, isSellable, shippingFee } from "./commerce";
import { genId } from "./crypto";
import { addBuyerPointTx, addWalletTx, audit, cancelWalletTx, ensureBuyerWallet, makeWalletTxAvailable } from "./services";
import { displayName, type Database, type OrderStatus, type ProductOrder, type Profile } from "./schema";

// ===========================================================================
// 라이브 상품 주문 규칙. 모두 tx() 안에서 호출한다.
//   구매자 포인트 결제 -> 발송 -> 배송완료(크리에이터 수수료 지급 가능)
//   취소하면 포인트와 재고를 되돌리고 대기 중인 수수료를 취소한다.
// ===========================================================================

const now = () => new Date().toISOString();

export interface OrderInput {
  broadcastId: string;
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

/** 주문에 성공하면 null, 실패하면 이유 */
export function placeOrder(db: Database, buyer: Profile, input: OrderInput): string | null {
  if (db.product_orders.some((o) => o.buyer_id === buyer.id && o.request_id === input.requestId)) return null;
  const broadcast = db.live_broadcasts?.find((b) => b.id === input.broadcastId);
  if (broadcast?.status !== "live") return "방송 중에만 구매할 수 있습니다.";
  const product = db.products.find((p) => p.id === input.productId);
  if (!product || !broadcast.products.includes(product.id) || !isSellable(product)) return "지금은 구매할 수 없는 상품입니다.";
  if (product.stock < input.quantity) return product.stock > 0 ? `재고가 ${product.stock}개 남았습니다.` : "품절된 상품입니다.";
  if (product.options.some((option, i) => !option.values.includes(input.options[i]))) return "옵션을 선택해 주세요.";

  const amount = product.price * input.quantity;
  const shipping = shippingFee(product, amount);
  const total = amount + shipping;
  if (total !== input.total) return "상품 금액이 바뀌었습니다. 창을 닫고 다시 확인해 주세요.";
  const balance = ensureBuyerWallet(db, buyer.id).point_balance;
  if (balance < total) return `포인트가 부족합니다. (보유 ${balance.toLocaleString("ko-KR")}P / 필요 ${total.toLocaleString("ko-KR")}P)`;

  const id = genId();
  const commission = creatorCommission({ ...product, price: amount });
  addBuyerPointTx(db, { buyerId: buyer.id, type: "spend", amount: -total, memo: `상품 구매: ${product.name}` });
  product.stock -= input.quantity;
  const reward = commission > 0 ? addWalletTx(db, {
    userId: broadcast.creator_id, type: "product_commission", amount: commission, status: "pending",
    relatedTable: "product_orders", relatedId: id, memo: `라이브 상품 판매 수수료: ${product.name}`,
  }) : null;
  const order: ProductOrder = {
    id,
    order_no: nextOrderNo(db),
    product_id: product.id,
    product_name: product.name,
    product_image: product.main_image_url,
    creator_id: broadcast.creator_id,
    creator_name: displayName(db.profiles.find((p) => p.id === broadcast.creator_id)) || broadcast.creator_name,
    shorts_link_id: null,
    broadcast_id: broadcast.id,
    buyer_id: buyer.id,
    request_id: input.requestId,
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
  audit(db, { actorId: buyer.id, action: "order_create", targetTable: "product_orders", targetId: id, after: { total } });
  return null;
}

/** 주문 상태를 바꾸고 포인트, 재고, 수수료를 함께 정리한다. 끝난 주문은 되돌리지 않는다. */
export function changeOrderStatus(db: Database, order: ProductOrder, status: OrderStatus, actorId: string): boolean {
  if (order.status === status || order.status === "delivered" || order.status === "cancelled") return false;
  audit(db, { actorId, action: "order_status", targetTable: "product_orders", targetId: order.id, before: { status: order.status }, after: { status } });
  order.status = status;
  order.updated_at = now();
  if (status === "delivered") {
    order.shipped_at ??= now();
    if (order.wallet_tx_id) makeWalletTxAvailable(db, order.wallet_tx_id);
  }
  if (status === "cancelled") {
    if (order.wallet_tx_id) cancelWalletTx(db, order.wallet_tx_id);
    // 샘플 주문에는 구매자 계정이 없다.
    if (order.buyer_id) {
      addBuyerPointTx(db, { buyerId: order.buyer_id, type: "refund", amount: order.amount + (order.shipping_fee ?? 0), memo: `상품 주문 취소: ${order.product_name}` });
      const product = db.products.find((p) => p.id === order.product_id);
      if (product) product.stock += order.quantity;
    }
  }
  return true;
}
