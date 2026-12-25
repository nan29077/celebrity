import { displayName, type Database, type Payment } from "../schema";
import { partnerReward } from "../partner";
import { netAfterFee } from "../money";
import { BRAND_NAME } from "../brand";
import { giftCardBrandLabel } from "../service-payment/catalog";
import { buyShorts, buyVideo } from "../market-purchase";
import { selectCreator } from "../custom-requests";
import {
  addBuyerPointTx,
  addPointTx,
  addWalletTx,
  audit,
  createAgencyPointCommission,
  createReferralRewardRecord,
  createSignupReferralReward,
} from "../services";

// ===========================================================================
// 결제 성공 시 비즈니스 효과 (요구사항 13). db.tx() 내부에서 호출.
// 멱등 처리를 위해 payment.status === "paid" 로 바뀐 직후 1회만 실행한다.
// ===========================================================================

const now = () => new Date().toISOString();

/** 결제하면 안 되는 상태면 그 이유를 돌려준다. 중복 결제나 이미 팔린 영상의 결제를 막는다. */
export function paymentBlocked(db: Database, payment: Payment): string | null {
  const user = db.profiles.find((p) => p.id === payment.user_id);
  if (!user) return "회원 정보를 찾을 수 없습니다.";
  switch (payment.payment_type) {
    case "signup_fee":
      return user.status === "pending" ? null : "이미 가입이 완료되었습니다.";
    case "partner_fee":
      return user.is_partner ? "이미 파트너 멤버십을 이용 중입니다." : null;
    case "video_purchase": {
      const video = db.videos.find((v) => v.id === payment.metadata_json.video_id);
      return video?.status === "available" ? null : "이미 판매되었거나 판매가 중지된 영상입니다.";
    }
    default:
      return null;
  }
}

export function applyPaymentEffects(db: Database, payment: Payment): void {
  switch (payment.payment_type) {
    case "market_order":
    case "request_escrow": {
      const user = db.profiles.find(p => p.id === payment.user_id && p.status === "active");
      if (!user) throw new Error("회원 상태를 확인하세요.");
      const meta = payment.metadata_json;
      if (payment.payment_type === "market_order") {
        const purchase = (meta.kind === "video" ? buyVideo : buyShorts)(db, user, String(meta.item_id), null, payment);
        if (!purchase.ok) throw new Error(purchase.message);
        meta.purchase_id = purchase.id;
      } else if (selectCreator(db, user, String(meta.application_id), payment) !== "ok") {
        throw new Error("의뢰 상태나 제안 금액이 변경되었습니다.");
      }
      break;
    }
    case "signup_fee": {
      // 가입비 결제 성공 -> 회원 active + 추천 수당 생성
      const user = db.profiles.find((p) => p.id === payment.user_id);
      if (user) {
        user.status = "active";
        user.updated_at = now();
        createSignupReferralReward(db, user.id);
        audit(db, {
          actorId: user.id,
          action: "signup_fee_paid",
          targetTable: "profiles",
          targetId: user.id,
        });
      }
      break;
    }

    case "subscription": {
      // 구독료 결제 성공 -> 구독 활성(30일 연장)
      const user = db.profiles.find((p) => p.id === payment.user_id);
      if (user) {
        const base =
          user.subscription_active_until &&
          new Date(user.subscription_active_until) > new Date()
            ? new Date(user.subscription_active_until)
            : new Date();
        base.setDate(base.getDate() + 30);
        user.subscription_active_until = base.toISOString();
        user.updated_at = now();
      }
      break;
    }

    case "point_charge": {
      // 포인트 충전 성공 -> 포인트 증가 (ledger). 구매자는 별도 지갑을 쓴다.
      if (db.profiles.some((p) => p.id === payment.user_id && p.role === "buyer")) {
        const { charge_method, brand } = payment.metadata_json;
        let memo = "포인트 충전";
        if (charge_method === "bank") memo = "테스트 가상계좌 입금";
        if (charge_method === "buy") memo = `테스트 ${giftCardBrandLabel(String(brand))} 구매·충전`;
        if (charge_method === "pin") memo = `${giftCardBrandLabel(String(brand))} PIN 충전`;
        const entry = addBuyerPointTx(db, { buyerId: payment.user_id, type: "charge", amount: payment.amount, memo });
        payment.metadata_json.buyer_point_transaction_id = entry.id;
        break;
      }
      addPointTx(db, {
        advertiserId: payment.user_id,
        type: "charge",
        amount: payment.amount,
        paymentId: payment.id,
        memo: "포인트 충전",
      });
      // 대행사 포인트 충전 시 → 실행사 포인트 지갑에 commission rate% 적립
      if (db.profiles.some(p => p.id === payment.user_id && p.role === "advertiser")) createAgencyPointCommission(db, payment.user_id, payment.amount, payment.id);
      break;
    }

    case "video_purchase": {
      // 영상 구매 성공 -> sold 처리 + 다운로드 권한 + 판매자 수익(수수료 차감)
      const videoId = String(payment.metadata_json.video_id ?? "");
      const video = db.videos.find((v) => v.id === videoId);
      if (!video) throw new Error("영상을 찾을 수 없습니다.");
      if (video.status === "sold") throw new Error("이미 판매 완료된 영상입니다.");

      video.status = "sold";
      video.sold_to_user_id = payment.user_id;
      video.sold_at = now();
      video.updated_at = now();

      const purchase = db.video_purchases.find(
        (p) => p.video_id === videoId && p.buyer_id === payment.user_id && p.status === "pending"
      );
      if (purchase) {
        purchase.status = "completed";
        purchase.payment_id = payment.id;
        purchase.updated_at = now();
      }

      // 판매자 정산: 플랫폼 수수료 차감 후 (판매는 즉시 완결 → available)
      const fee = db.settings.video_sale_platform_fee_rate;
      const net = netAfterFee(payment.amount, fee);
      addWalletTx(db, {
        userId: video.creator_id,
        type: "video_sale",
        amount: net,
        status: "available",
        relatedTable: "videos",
        relatedId: video.id,
        memo: `영상 판매 수익 (플랫폼 수수료 ${fee}% 차감)`,
      });
      break;
    }

    case "custom_video_order": {
      // 제작 의뢰 결제 성공 -> 의뢰 open (escrow 보관)
      const requestId = String(payment.metadata_json.request_id ?? "");
      const req = db.custom_video_requests.find((r) => r.id === requestId);
      if (req) {
        req.status = "open";
        req.payment_id = payment.id;
        req.updated_at = now();
      }
      break;
    }

    case "partner_fee": {
      // 파트너 요금제 결제 성공 -> is_partner=true + 추천인 수당
      const user = db.profiles.find((p) => p.id === payment.user_id);
      if (user) {
        user.is_partner = true;
        user.updated_at = now();
        // 추천인에게 정책 설정의 수당을 적립한다 (pending)
        const reward = partnerReward(db.settings);
        if (user.referred_by_user_id) {
          const referrer = db.profiles.find((p) => p.id === user.referred_by_user_id);
          if (referrer) {
            createReferralRewardRecord(db, referrer.id, user.id, reward, `${displayName(user)} ${BRAND_NAME} 파트너 가입 추천 수당 ${reward.toLocaleString("ko-KR")}원`);
          }
        }
        audit(db, {
          actorId: user.id,
          action: "partner_fee_paid",
          targetTable: "profiles",
          targetId: user.id,
        });
      }
      break;
    }
  }
}
