import { genId } from "./crypto";
import { marketQuote, type MarketQuote } from "./market-checkout";
import { percentOf } from "./money";
import { addBuyerPointTx, addPointTx, addWalletTx, audit, ensureBuyerWallet, ensurePointWallet, ensureWallet, notify } from "./services";
import { displayName, type Database, type Profile, type ShortsMarketItem, type ShortsMarketPaymentSource, type Video } from "./schema";
import { isUploadPath } from "./uploads";
import { restoreGifts } from "./payment/membership";
import { pgReview } from "./payment/provider";
import type { Payment } from "./schema";

// ===========================================================================
// 숏폼 마켓(여러 번 판매)과 독점 영상(한 명에게만 판매)의 구매·환불 규칙.
// 모두 tx() 안에서 호출한다. 실패하면 이유를, 성공하면 구매 id를 돌려준다.
// ===========================================================================

const now = () => new Date().toISOString();
const won = (amount: number) => amount.toLocaleString("ko-KR");

export type MarketKind = "shorts" | "video";
export type PurchaseResult = { ok: true; id: string } | { ok: false; message: string };

/** 열 수 있는 원본인지. 예시 데이터의 주소(*.test)는 실제로 열리지 않는다. */
export function openable(url: string | null | undefined): string | null {
  if (isUploadPath(url)) return `${url}?download=1`;
  if (!url || !URL.canParse(url)) return null;
  const { protocol, hostname } = new URL(url);
  return /^https?:$/.test(protocol) && !hostname.endsWith(".test") ? url : null;
}

/** 구매자에게 줄 원본이 준비되었는지 */
export const shortsReady = (item: ShortsMarketItem) => !!item.original_file;
export const videoReady = (video: Video) => !!openable(video.original_video_url);

/** 정지되거나 탈퇴한 크리에이터의 상품은 마켓에 내놓지 않는다. 예시 상품은 회원이 없을 수 있다. */
export function sellerOpen(db: Database, creatorId: string): boolean {
  const seller = db.profiles.find((p) => p.id === creatorId);
  return !seller || seller.status === "active";
}
export const shortsOnSale = (db: Database, item: ShortsMarketItem | undefined): item is ShortsMarketItem =>
  item?.status === "approved" && !item.paused && sellerOpen(db, item.creator_id);
export const videoOnSale = (db: Database, video: Video | undefined): video is Video =>
  video?.status === "available" && !video.paused && sellerOpen(db, video.creator_id);

/** 구매자가 확인한 금액과 결제 직전의 판매가·잔액을 대조한 뒤 역할별 지갑에서 차감한다. */
function pay(db: Database, user: Profile, price: number, title: string, relatedId: string, confirmed: MarketQuote | null):
  { paid_from: ShortsMarketPaymentSource; discount_used: number } | string {
  const memo = `영상 구매: ${title}`;
  if (user.role === "buyer") {
    const wallet = ensureBuyerWallet(db, user.id);
    const { discount, points, remaining } = marketQuote(price, wallet, !!confirmed?.discount);
    if (!confirmed || confirmed.price !== price || confirmed.discount !== discount ||
        confirmed.points !== points || confirmed.remaining !== remaining) {
      return "판매가나 잔액이 변경되었습니다. 금액을 다시 확인해 주세요.";
    }
    if (remaining < 0) return `포인트가 부족합니다. (보유 ${won(wallet.point_balance)}P / 필요 ${won(points)}P)`;
    wallet.discount_balance -= discount;
    addBuyerPointTx(db, { buyerId: user.id, type: "spend", amount: -points, memo: discount ? `${memo} (할인 ${won(discount)}원 적용)` : memo });
    return { paid_from: "buyer_point", discount_used: discount };
  }
  if (user.role === "admin") {
    // 최고관리자의 마켓 구매는 광고 예산에서 차감한다.
    const balance = ensurePointWallet(db, user.id).point_balance;
    if (balance < price) return `광고 예산이 부족합니다. (보유 ${won(balance)}P / 필요 ${won(price)}P)`;
    addPointTx(db, { advertiserId: user.id, type: "spend", amount: -price, memo });
    return { paid_from: "advertiser_point", discount_used: 0 };
  }
  if (user.role !== "creator") return "구매할 수 없는 계정입니다.";
  // 크리에이터는 출금 가능한 수익으로 결제한다.
  const balance = ensureWallet(db, user.id).available_balance;
  if (balance < price) return `잔액이 부족합니다. (보유 ${won(balance)}원 / 필요 ${won(price)}원)`;
  addWalletTx(db, { userId: user.id, type: "market_purchase", amount: -price, status: "available", relatedTable: "market_purchases", relatedId, memo });
  return { paid_from: "creator_wallet", discount_used: 0 };
}

/** 판매 수수료를 뺀 금액을 크리에이터에게 바로 지급한다. */
function payCreator(db: Database, creatorId: string, price: number, title: string, table: string, relatedId: string) {
  const fee = percentOf(price, db.settings.video_sale_platform_fee_rate ?? 0);
  addWalletTx(db, {
    userId: creatorId, type: "video_sale", amount: price - fee, status: "available",
    relatedTable: table, relatedId, memo: `영상 판매 수익: ${title}`,
  });
  return { platform_fee: fee, creator_payout: price - fee };
}

// 심사 결제는 승인과 상품 지급이 같은 트랜잭션에서 처리된다.
function directPayment(payment: Payment, user: Profile, kind: MarketKind, id: string, price: number) {
  if (!pgReview() || payment.payment_type !== "market_order" || payment.status !== "paid" ||
      payment.user_id !== user.id || payment.amount !== price || payment.metadata_json.kind !== kind ||
      payment.metadata_json.item_id !== id) throw new Error("구매 정보를 다시 확인해 주세요.");
  return { paid_from: "checkout" as const, discount_used: 0 };
}

export function buyShorts(db: Database, user: Profile, itemId: string, confirmed: MarketQuote | null = null, payment?: Payment): PurchaseResult {
  const item = db.shorts_market_items?.find((i) => i.id === itemId);
  if (!shortsOnSale(db, item)) return { ok: false, message: "존재하지 않거나 구매할 수 없는 영상입니다." };
  if (item.creator_id === user.id) return { ok: false, message: "본인이 등록한 영상은 구매할 수 없습니다." };
  db.shorts_market_purchases ??= [];
  const already = db.shorts_market_purchases.find((p) => p.item_id === itemId && p.buyer_id === user.id && p.status === "completed");
  if (already) return payment ? { ok: false, message: "이미 구매한 영상입니다." } : { ok: true, id: already.id };
  if (!shortsReady(item)) return { ok: false, message: "원본 파일을 준비 중인 영상입니다. 원본이 등록된 뒤 구매할 수 있습니다." };
  const paid = payment ? directPayment(payment, user, "shorts", item.id, item.price) : pay(db, user, item.price, item.title, item.id, confirmed);
  if (typeof paid === "string") return { ok: false, message: paid };
  const purchase = {
    id: genId(), item_id: item.id, buyer_id: user.id, buyer_name: user.name, creator_id: item.creator_id,
    amount: item.price, ...payCreator(db, item.creator_id, item.price, item.title, "shorts_market_items", item.id), ...paid,
    status: "completed" as const, download_count: 0, created_at: now(), updated_at: now(),
  };
  db.shorts_market_purchases.push(purchase);
  notify(db, item.creator_id, `[${item.title}] 숏폼이 팔려 ${won(purchase.creator_payout)}원이 적립되었습니다.`, "/creator/wallet");
  audit(db, { actorId: user.id, action: "purchase_shorts_market_item", targetTable: "shorts_market_purchases", targetId: purchase.id });
  return { ok: true, id: purchase.id };
}

/** 독점 영상은 한 명에게만 판다. */
export function buyVideo(db: Database, user: Profile, videoId: string, confirmed: MarketQuote | null = null, payment?: Payment): PurchaseResult {
  const video = db.videos.find((v) => v.id === videoId);
  if (!video) return { ok: false, message: "영상을 찾을 수 없습니다." };
  const already = db.video_purchases.find((p) => p.video_id === videoId && p.buyer_id === user.id && p.status === "completed");
  if (already) return payment ? { ok: false, message: "이미 구매한 영상입니다." } : { ok: true, id: already.id };
  if (!videoOnSale(db, video)) return { ok: false, message: "이미 판매되었거나 판매가 중지된 영상입니다." };
  if (video.creator_id === user.id) return { ok: false, message: "본인이 등록한 영상은 구매할 수 없습니다." };
  if (!videoReady(video)) return { ok: false, message: "원본을 준비 중인 영상입니다. 원본이 등록된 뒤 구매할 수 있습니다." };
  const paid = payment ? directPayment(payment, user, "video", video.id, video.price) : pay(db, user, video.price, video.title, video.id, confirmed);
  if (typeof paid === "string") return { ok: false, message: paid };
  const purchase = {
    id: genId(), buyer_id: user.id, video_id: video.id, payment_id: payment?.id ?? null, amount: video.price,
    ...payCreator(db, video.creator_id, video.price, video.title, "videos", video.id), ...paid,
    status: "completed" as const, download_count: 0, created_at: now(), updated_at: now(),
  };
  db.video_purchases.push(purchase);
  video.status = "sold";
  video.sold_to_user_id = user.id;
  video.sold_at = now();
  video.updated_at = now();
  // 외부 판매처에서 다시 팔리지 않게 한다.
  video.studio_enabled = false;
  video.studio_approved = false;
  notify(db, video.creator_id, `[${video.title}] 독점 영상이 팔려 ${won(purchase.creator_payout)}원이 적립되었습니다.`, "/creator/wallet");
  audit(db, { actorId: user.id, action: "purchase_video", targetTable: "video_purchases", targetId: purchase.id });
  return { ok: true, id: purchase.id };
}

/**
 * 최고관리자 환불. 낸 수단으로 돌려주고 크리에이터 수익도 되돌린다.
 * 크리에이터가 이미 출금했다면 잔액이 음수가 되고 다음 수익에서 빠진다.
 */
export function refundMarketPurchase(db: Database, adminId: string, id: string, reason: string): string | null {
  const shorts = db.shorts_market_purchases?.find((p) => p.id === id);
  const purchase = shorts ?? db.video_purchases.find((p) => p.id === id);
  if (purchase?.status !== "completed") return "환불할 수 있는 구매가 아닙니다.";
  const video = shorts ? null : db.videos.find((v) => v.id === (purchase as { video_id: string }).video_id);
  const title = shorts ? db.shorts_market_items.find((i) => i.id === shorts.item_id)?.title : video?.title;
  const creatorId = shorts?.creator_id ?? video?.creator_id;
  // 결제창으로 산 예전 영상은 결제 내역에서 환불한다.
  if (!purchase.paid_from) return "예전 결제로 산 영상입니다. 결제 내역에서 환불해 주세요.";
  const memo = `영상 구매 환불: ${title ?? "삭제된 영상"}`;
  const discount = purchase.discount_used ?? 0;
  if (purchase.paid_from === "checkout") {
    const payment = db.payments.find(p => p.payment_type === "market_order" && p.metadata_json.purchase_id === id && p.status === "paid");
    if (!payment) return "결제 내역을 찾을 수 없습니다.";
    restoreGifts(db, payment);
    payment.status = "refunded";
    payment.metadata_json.refund_reason = reason;
    payment.metadata_json.refunded_at = now();
  } else if (purchase.paid_from === "buyer_point") {
    ensureBuyerWallet(db, purchase.buyer_id).discount_balance += discount;
    addBuyerPointTx(db, { buyerId: purchase.buyer_id, type: "refund", amount: purchase.amount - discount, memo: discount ? `${memo} (할인 ${won(discount)}원 복원)` : memo });
  } else if (purchase.paid_from === "advertiser_point") {
    addPointTx(db, { advertiserId: purchase.buyer_id, type: "refund", amount: purchase.amount, memo });
  } else {
    addWalletTx(db, { userId: purchase.buyer_id, type: "market_purchase", amount: purchase.amount, status: "available", memo });
  }
  if (creatorId && purchase.creator_payout) {
    addWalletTx(db, { userId: creatorId, type: "adjustment", amount: -purchase.creator_payout, status: "available", relatedTable: "market_purchases", relatedId: id, memo: `영상 판매 환불 차감: ${title ?? ""}` });
  }
  purchase.status = "refunded";
  purchase.updated_at = now();
  if (video) {
    // 원본을 이미 받아 갔으면 독점으로 다시 팔 수 없으므로 숨긴다.
    video.status = purchase.download_count > 0 ? "hidden" : "available";
    video.sold_to_user_id = null;
    video.sold_at = null;
    video.updated_at = now();
  }
  const buyer = db.profiles.find((p) => p.id === purchase.buyer_id);
  notify(db, purchase.buyer_id, `[${title ?? "영상"}] 구매가 환불되었습니다.`, buyer?.role === "creator" ? "/creator/wallet" : "/buyer/points");
  notify(db, creatorId, `[${title ?? "영상"}] 판매가 환불되어 수익에서 ${won(purchase.creator_payout ?? 0)}원을 뺐습니다.`, "/creator/wallet");
  audit(db, { actorId: adminId, action: "refund_purchase", targetTable: shorts ? "shorts_market_purchases" : "video_purchases", targetId: id, after: { amount: purchase.amount, reason } });
  return null;
}

export interface MarketVideo {
  id: string;
  title: string;
  description: string;
  creator: string;
  creatorId: string;
  price: number;
  platform: Video["platform"];
  seconds: number;
  tags: string[];
  thumbnail: string | null;
  preview: string | null;
  ready: boolean;
}

/** 원본 주소를 뺀 공개 정보 */
export function marketVideo(db: Database, v: Video): MarketVideo {
  return {
    id: v.id, title: v.title, description: v.description, price: v.price, platform: v.platform, seconds: v.duration_seconds,
    creator: displayName(db.profiles.find((p) => p.id === v.creator_id)) || "크리에이터", creatorId: v.creator_id,
    tags: v.tags, thumbnail: v.thumbnail_url, preview: v.preview_video_url, ready: videoReady(v),
  };
}
