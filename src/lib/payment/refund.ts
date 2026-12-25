import { genId } from "../crypto";
import { addBuyerPointTx, addPointTx, addWalletTx, audit, cancelWalletTx, ensureBuyerWallet, ensurePointWallet, notify } from "../services";
import type { Database, Payment } from "../schema";
import { restoreGifts } from "./membership";
import { hasCheckout, paymentMode } from "./provider";

// 결제 완료 건의 환불 규칙. 결제로 생긴 효과를 되돌리고 원장에 남긴다.
// 실제 돈은 토스 결제면 취소 API로, 계좌 입금이면 관리자가 직접 돌려준다.

const now = () => new Date().toISOString();

/** 환불할 수 없으면 이유, 할 수 있으면 null */
export function refundBlocked(db: Database, payment: Payment): string | null {
  if (payment.status !== "paid") return "결제가 완료된 건만 환불할 수 있습니다.";
  if (payment.payment_type === "market_order") return "영상 구매 내역에서 환불해 주세요.";
  if (payment.payment_type === "request_escrow") return "맞춤 의뢰 관리에서 취소해 주세요.";
  if (payment.payment_type === "live_product") return "상품 주문에서 취소해 주세요.";
  if (payment.payment_type === "service_fee") return "서비스 이용대금에서 취소해 주세요.";
  if (payment.payment_type === "gift_card_purchase") return "서비스 이용대금의 상품권 목록에서 환불해 주세요.";
  const user = db.profiles.find((p) => p.id === payment.user_id);
  if (!user) return "회원 정보를 찾을 수 없습니다.";
  switch (payment.payment_type) {
    case "point_charge": {
      if (!hasCheckout(payment)) return "테스트 충전은 환불 대상이 아닙니다.";
      const balance = user.role === "buyer" ? ensureBuyerWallet(db, user.id).point_balance : ensurePointWallet(db, user.id).point_balance;
      return balance < payment.amount ? `이미 사용한 포인트가 있습니다. (남은 포인트 ${balance.toLocaleString("ko-KR")}P)` : null;
    }
    case "partner_fee":
      if (!user.is_partner) return "이미 파트너가 아닌 회원입니다.";
      return db.payout_requests.some((r) => r.user_id === user.id && ["requested", "approved"].includes(r.status))
        ? "처리 중인 출금 신청을 먼저 정리해 주세요." : null;
    case "custom_video_order":
      return "영상 의뢰 관리에서 취소해 주세요.";
    default:
      return null;
  }
}

/** 이 회원 때문에 생긴 추천 수당을 되돌린다. 이미 지급한 수당은 추천인의 잔액에서 뺀다. */
function revokeReferral(db: Database, refereeId: string, since: string) {
  for (const reward of db.referral_rewards.filter((r) => r.referee_id === refereeId && r.status !== "CANCELLED" && r.created_at >= since)) {
    const paid = db.wallet_transactions.find((t) => t.id === reward.wallet_tx_id);
    if (paid && !cancelWalletTx(db, paid.id)) {
      addWalletTx(db, { userId: reward.referrer_id, type: "adjustment", amount: -reward.amount, status: "available", relatedTable: "referral_rewards", relatedId: reward.id, memo: "추천한 회원의 환불로 수당 회수" });
    }
    reward.status = "CANCELLED";
  }
}

export function applyRefund(db: Database, payment: Payment, adminId: string, reason: string): void {
  if (payment.status !== "paid") return;
  const user = db.profiles.find((p) => p.id === payment.user_id)!;
  switch (payment.payment_type) {
    case "point_charge":
      if (user.role === "buyer") addBuyerPointTx(db, { buyerId: user.id, type: "adjustment", amount: -payment.amount, memo: "포인트 충전 환불" });
      else addPointTx(db, { advertiserId: user.id, type: "adjustment", amount: -payment.amount, paymentId: payment.id, memo: "포인트 충전 환불" });
      break;
    case "partner_fee":
      user.is_partner = false;
      revokeReferral(db, user.id, payment.paid_at ?? payment.created_at);
      break;
    case "signup_fee":
      user.status = "pending";
      // 다시 결제하고 가입할 수 있도록 새 결제 건을 만든다.
      db.payments.push({
        id: genId(), user_id: user.id, payment_type: "signup_fee", amount: payment.amount, status: "pending",
        provider: paymentMode(), provider_payment_id: null, metadata_json: {}, created_at: now(), paid_at: null,
      });
      revokeReferral(db, user.id, payment.paid_at ?? payment.created_at);
      break;
    case "subscription":
      if (user.subscription_active_until) {
        user.subscription_active_until = new Date(Date.parse(user.subscription_active_until) - 30 * 86_400_000).toISOString();
      }
      break;
    case "video_purchase": {
      // 예전에 결제창으로 산 독점 영상
      const purchase = db.video_purchases.find((p) => p.payment_id === payment.id && p.status === "completed");
      const video = db.videos.find((v) => v.id === payment.metadata_json.video_id);
      if (video) {
        const sale = db.wallet_transactions.find((t) => t.type === "video_sale" && t.related_id === video.id && t.amount > 0);
        if (sale) addWalletTx(db, { userId: video.creator_id, type: "adjustment", amount: -sale.amount, status: "available", relatedTable: "videos", relatedId: video.id, memo: `영상 판매 환불 차감: ${video.title}` });
        video.status = purchase?.download_count ? "hidden" : "available";
        video.sold_to_user_id = null;
        video.sold_at = null;
      }
      if (purchase) purchase.status = "refunded";
      break;
    }
  }
  restoreGifts(db, payment);
  user.updated_at = now();
  payment.status = "refunded";
  notify(db, user.id, `결제한 ${payment.amount.toLocaleString("ko-KR")}원이 환불 처리되었습니다. 사유: ${reason}`, user.role === "buyer" ? "/buyer/points" : "/creator");
  payment.metadata_json = { ...payment.metadata_json, refund_reason: reason, refunded_at: now() };
  audit(db, { actorId: adminId, action: "payment_refunded", targetTable: "payments", targetId: payment.id, after: { amount: payment.amount, reason } });
}
