"use server";

import { revalidatePath } from "next/cache";
import { tx } from "../db";
import { requireAdmin } from "../auth";
import { genId } from "../crypto";
import { wholeNumber } from "../input";
import { keepCampaignPrices } from "../queries";
import { openPrivate } from "../private-data";
import { addBuyerPointTx, audit, ensureBuyerWallet, makeWalletTxAvailable, notify } from "../services";
import type { ActionState } from "@/components/form";
import type { Platform, Role, UserStatus } from "../schema";

const now = () => new Date().toISOString();
const num = (fd: FormData, k: string) => wholeNumber(fd.get(k));
const bool = (fd: FormData, k: string) => fd.get(k) === "on" || fd.get(k) === "1";

// === 4.1/4.2 구독료·추천수당 설정 (광고주 가입비 제외) ==================
export async function updateFeesAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const roles: Role[] = ["creator"];
  tx((db) => {
    for (const role of roles) {
      const f = db.settings.fees[role];
      // 광고주는 가입비 항목 미사용
      if (role === "creator") {
        f.signup_fee_enabled = bool(fd, `${role}_signup_enabled`);
        f.signup_fee_amount = num(fd, `${role}_signup_amount`);
        f.subscription_enabled = bool(fd, `${role}_sub_enabled`);
        f.subscription_amount = num(fd, `${role}_sub_amount`);
      }
      f.referral_reward_amount = num(fd, `${role}_referral_amount`);
    }
    db.settings.updated_at = now();
    audit(db, { actorId: admin.id, action: "update_fees", targetTable: "settings" });
  });
  revalidatePath("/admin/settings");
}

// === 4.3 영상 제작 단가 ================================================
export async function updateVideoPricingAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  tx((db) => {
    keepCampaignPrices(db);
    db.settings.video_pricing_tiers = db.settings.video_pricing_tiers.map((t) => ({
      ...t,
      amount: num(fd, `tier_${t.key}`),
      advertiser_charge: num(fd, `tier_${t.key}_charge`),
    }));
    db.settings.updated_at = now();
    audit(db, { actorId: admin.id, action: "update_video_pricing", targetTable: "settings" });
  });
  revalidatePath("/admin/settings");
}

// === 4.4 영상 판매 수수료 ==============================================
export async function updateVideoSaleAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  tx((db) => {
    db.settings.video_sale_platform_fee_rate = Math.min(100, num(fd, "platform_fee_rate"));
    db.settings.custom_request_fee_rate = Math.min(100, num(fd, "custom_request_fee_rate"));
    db.settings.video_auto_approve = bool(fd, "video_auto_approve");
    db.settings.updated_at = now();
    audit(db, { actorId: admin.id, action: "update_video_sale", targetTable: "settings" });
  });
  revalidatePath("/admin/settings");
}

// === 4.5 배포 단가 ====================================================
export async function updateDistributionAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  tx((db) => {
    keepCampaignPrices(db);
    db.settings.distribution_rates = db.settings.distribution_rates.map((r) => ({
      ...r,
      creator_payout: num(fd, `${r.platform}_payout`),
      advertiser_charge: num(fd, `${r.platform}_charge`),
    }));
    db.settings.extra_creation_creator_payout = num(fd, "extra_creation_creator_payout");
    db.settings.extra_creation_advertiser_charge = num(fd, "extra_creation_advertiser_charge");
    db.settings.updated_at = now();
    audit(db, { actorId: admin.id, action: "update_distribution", targetTable: "settings" });
  });
  revalidatePath("/admin/settings");
}

// === 카테고리 관리 ====================================================
export async function addCategoryAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const platform = String(fd.get("platform") || "youtube") as Platform;
  const name = String(fd.get("name") || "").trim();
  if (!name || !["youtube", "instagram", "tiktok"].includes(platform)) return;
  tx((db) => {
    db.categories.push({
      id: genId(),
      platform,
      name,
      slug: `${platform}-${Date.now()}`,
      parent_id: null,
      sort_order: db.categories.filter((c) => c.platform === platform).length,
      is_active: true,
    });
    audit(db, { actorId: admin.id, action: "add_category", targetTable: "categories" });
  });
  revalidatePath("/admin/categories");
}

export async function toggleCategoryAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") || "");
  tx((db) => {
    const c = db.categories.find((x) => x.id === id);
    if (!c) return;
    c.is_active = !c.is_active;
    audit(db, { actorId: admin.id, action: "toggle_category", targetTable: "categories", targetId: id, after: { is_active: c.is_active } });
  });
  revalidatePath("/admin/categories");
}

// === 회원 상태 변경 ===================================================
export async function setMemberStatusAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") || "");
  const status = String(fd.get("status") || "active") as UserStatus;
  if (!["active", "pending", "suspended", "withdrawn"].includes(status)) return;
  tx((db) => {
    const u = db.profiles.find((x) => x.id === id);
    if (!u || u.role === "admin") return;
    const before = u.status;
    u.status = status;
    u.updated_at = now();
    audit(db, {
      actorId: admin.id,
      action: "set_member_status",
      targetTable: "profiles",
      targetId: id,
      before: { status: before },
      after: { status },
    });
  });
  revalidatePath("/admin/members");
}

// === SNS 채널 인증 =====================================================
export async function verifyChannelAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("channel_id") || "");
  const verified = fd.get("verified") === "1";
  tx((db) => {
    const social = db.social_accounts.find((x) => x.id === id);
    const channel = social ?? db.creator_youtube_channels.find((x) => x.id === id);
    const status = verified ? "verified" : "unverified";
    if (!channel || channel.verified_status === status) return;
    channel.verified_status = status;
    channel.updated_at = now();
    const name = "account_name" in channel ? channel.account_name : channel.channel_name;
    notify(db, channel.creator_id, verified ? `${name} 채널이 인증되었습니다.` : `${name} 채널의 인증이 해제되었습니다.`, "/creator/social");
    audit(db, {
      actorId: admin.id, action: verified ? "verify_channel" : "unverify_channel",
      targetTable: social ? "social_accounts" : "creator_youtube_channels", targetId: id,
    });
  });
  revalidatePath("/admin/members", "layout");
  revalidatePath("/creator", "layout");
}

// === 영상 판매 승인/반려 ==============================================
export async function approveVideoAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") || "");
  const approve = fd.get("approve") === "1";
  const reason = String(fd.get("reason") || "").trim().slice(0, 500);
  tx((db) => {
    const v = db.videos.find((x) => x.id === id);
    // 판매 중인 영상도 사유를 적어 내릴 수 있다.
    if (!v || !(v.status === "pending_review" || (!approve && v.status === "available"))) return;
    const stopped = v.status === "available";
    v.status = approve ? "available" : "rejected";
    v.reject_reason = approve ? null : reason || "등록 기준에 맞지 않습니다.";
    if (!approve) v.studio_enabled = v.studio_approved = false;
    notify(db, v.creator_id, approve ? `[${v.title}] 독점 영상이 승인되어 마켓에 공개되었습니다.`
      : `[${v.title}] 독점 영상 ${stopped ? "판매가 중지되었습니다" : "등록이 반려되었습니다"}. 사유: ${v.reject_reason}`, "/creator/videos");
    v.updated_at = now();
    audit(db, {
      actorId: admin.id,
      action: approve ? "approve_video" : "reject_video",
      targetTable: "videos",
      targetId: id,
      after: approve ? undefined : { reason: v.reject_reason },
    });
  });
  revalidatePath("/admin/videos");
  revalidatePath("/creator/videos");
  revalidatePath("/shorts-market", "layout");
}

// === 추천 수당 지급가능 처리 (pending -> available) ===================
export async function releaseWalletTxAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") || "");
  tx((db) => {
    const pending = db.wallet_transactions.find((t) => t.id === id);
    // 상품 수수료는 배송이 끝나야 확정된다. 먼저 풀면 주문을 취소해도 회수할 수 없다.
    if (!pending || pending.type === "product_commission" || !makeWalletTxAvailable(db, id)) return;
    notify(db, pending.user_id, `수익 ${pending.amount.toLocaleString("ko-KR")}원을 출금할 수 있습니다.`, "/creator/wallet");
    // 추천인 관리 화면에도 같은 수당이 있으면 지급 완료로 맞춘다.
    const reward = db.referral_rewards.find((r) => r.wallet_tx_id === id && r.status === "PENDING");
    if (reward) {
      reward.status = "PAID";
      reward.paid_at = now();
    }
    audit(db, { actorId: admin.id, action: "release_wallet_tx", targetTable: "wallet_transactions", targetId: id });
  });
  revalidatePath("/admin/payouts");
}

// === 출금 신청 처리 ===================================================
export async function processPayoutAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") || "");
  const decision = String(fd.get("decision") || ""); // approve | reject | paid
  const reason = String(fd.get("reason") || "").trim().slice(0, 300);
  tx((db) => {
    const pr = db.payout_requests.find((x) => x.id === id);
    if (!pr) return;
    if (decision === "approve" && pr.status === "requested") {
      pr.status = "approved";
    } else if (decision === "reject" && (pr.status === "requested" || pr.status === "approved")) {
      pr.status = "rejected";
      pr.admin_memo = reason || "출금 정보를 확인해 주세요.";
      // 반려 시 묶었던 금액을 available 로 환원
      const w = db.wallets.find((x) => x.user_id === pr.user_id);
      if (w) {
        w.available_balance += pr.amount;
        w.updated_at = now();
      }
      pr.processed_at = now();
      pr.resident_id_number = null; // 지급하지 않으므로 보관할 이유가 없다.
      // 관련 출금 거래 취소
      db.wallet_transactions
        .filter((t) => t.related_id === pr.id && t.type === "payout")
        .forEach((t) => (t.status = "cancelled"));
    } else if (decision === "paid" && pr.status === "approved") {
      pr.status = "paid";
      pr.processed_at = now();
      const w = db.wallets.find((x) => x.user_id === pr.user_id);
      if (w) {
        w.paid_balance += pr.amount;
        w.updated_at = now();
      }
      db.wallet_transactions
        .filter((t) => t.related_id === pr.id && t.type === "payout")
        .forEach((t) => (t.status = "paid"));
    } else return; // 이미 처리된 신청
    const amount = pr.amount.toLocaleString("ko-KR");
    notify(db, pr.user_id, decision === "approve" ? `출금 신청 ${amount}원이 승인되었습니다. 곧 이체됩니다.`
      : decision === "paid" ? `출금 신청 ${amount}원의 이체를 마쳤습니다.`
      : `출금 신청 ${amount}원이 반려되어 지급 가능 수익으로 돌아갔습니다. 사유: ${pr.admin_memo}`, "/creator/wallet");
    audit(db, {
      actorId: admin.id,
      action: `payout_${decision}`,
      targetTable: "payout_requests",
      targetId: id,
    });
  });
  revalidatePath("/admin/payouts");
  revalidatePath("/creator/wallet");
}

// === 원천징수용 주민등록번호 확인 (열람 기록을 남긴다) ==================
export async function revealResidentIdAction(id: string): Promise<string | null> {
  const admin = await requireAdmin();
  return tx((db) => {
    const pr = db.payout_requests.find((x) => x.id === id);
    if (!pr?.resident_id_number) return null;
    audit(db, { actorId: admin.id, action: "view_resident_id", targetTable: "payout_requests", targetId: id });
    return openPrivate(pr.resident_id_number);
  });
}

// === 원천징수 신고를 마친 주민등록번호 폐기 =============================
export async function discardResidentIdAction(id: string): Promise<void> {
  const admin = await requireAdmin();
  tx((db) => {
    const pr = db.payout_requests.find((x) => x.id === id);
    if (!pr?.resident_id_number) return;
    pr.resident_id_number = null;
    audit(db, { actorId: admin.id, action: "discard_resident_id", targetTable: "payout_requests", targetId: id });
  });
  revalidatePath("/admin/payouts");
}

// === 추천인 제도 ON/OFF + 유료 부업 ======================================
export async function updateReferralSystemAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  tx((db) => {
    db.settings.referral_system_enabled = bool(fd, "referral_system_enabled");
    db.settings.is_paid_model = bool(fd, "is_paid_model");
    db.settings.updated_at = now();
    audit(db, { actorId: admin.id, action: "update_referral_system", targetTable: "settings" });
  });
  revalidatePath("/admin/settings");
}

// === 파트너 멤버십 금액, 추천 수당, 최소 출금액 =========================
export async function updatePartnerPolicyAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  tx((db) => {
    db.settings.partner_fee = Math.max(1000, num(fd, "partner_fee"));
    db.settings.partner_referral_reward = num(fd, "partner_referral_reward");
    db.settings.min_payout_amount = Math.max(1000, num(fd, "min_payout_amount"));
    db.settings.updated_at = now();
    audit(db, { actorId: admin.id, action: "update_partner_policy", targetTable: "settings" });
  });
  revalidatePath("/admin/settings");
  revalidatePath("/partner");
}

// === 구매자 할인 잔액 지급 ==============================================
export async function grantDiscountAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(fd.get("member_id") || "");
  const amount = num(fd, "amount");
  const memo = String(fd.get("memo") || "").trim().slice(0, 100) || "운영팀 지급";
  if (amount < 100 || amount > 1_000_000) return { ok: false, message: "100원 이상 100만원 이하로 입력하세요." };
  const saved = tx((db) => {
    if (!db.profiles.some((p) => p.id === id && p.role === "buyer")) return false;
    ensureBuyerWallet(db, id).discount_balance += amount;
    notify(db, id, `할인 잔액 ${amount.toLocaleString("ko-KR")}원을 받았습니다. (${memo})`, "/buyer/points#discount");
    addBuyerPointTx(db, { buyerId: id, type: "earn", amount: 0, memo: `할인 잔액 ${amount.toLocaleString("ko-KR")}원 지급: ${memo}` });
    audit(db, { actorId: admin.id, action: "grant_discount", targetTable: "buyer_wallets", targetId: id, after: { amount, memo } });
    return true;
  });
  revalidatePath("/admin/members/" + id);
  return saved ? { ok: true, message: `할인 잔액 ${amount.toLocaleString("ko-KR")}원을 지급했습니다.` } : { ok: false, message: "구매자를 찾을 수 없습니다." };
}

// === 추천인 수당 지급 처리 (PENDING → PAID) ============================
export async function payReferralRewardAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") || "");
  tx((db) => {
    const reward = db.referral_rewards.find((r) => r.id === id);
    if (!reward || reward.status !== "PENDING") return;
    reward.status = "PAID";
    notify(db, reward.referrer_id, `추천 수당 ${reward.amount.toLocaleString("ko-KR")}원을 출금할 수 있습니다.`, "/creator/wallet");
    reward.paid_at = now();
    // 연관 wallet_tx를 available로 전환
    if (reward.wallet_tx_id) {
      makeWalletTxAvailable(db, reward.wallet_tx_id);
    }
    audit(db, {
      actorId: admin.id,
      action: "pay_referral_reward",
      targetTable: "referral_rewards",
      targetId: id,
    });
  });
  revalidatePath("/admin/referrals");
}

// === 추천인 수당 취소 (PENDING → CANCELLED) ============================
export async function cancelReferralRewardAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") || "");
  tx((db) => {
    const reward = db.referral_rewards.find((r) => r.id === id);
    if (!reward || reward.status !== "PENDING") return;
    reward.status = "CANCELLED";
    notify(db, reward.referrer_id, `추천 수당 ${reward.amount.toLocaleString("ko-KR")}원이 취소되었습니다.`, "/creator/referrals");
    // 연관 wallet_tx 취소
    if (reward.wallet_tx_id) {
      const wtx = db.wallet_transactions.find((t) => t.id === reward.wallet_tx_id);
      if (wtx && wtx.status === "pending") {
        const w = db.wallets.find((x) => x.user_id === wtx.user_id);
        if (w) w.pending_balance -= wtx.amount;
        wtx.status = "cancelled";
        wtx.updated_at = now();
      }
    }
    audit(db, {
      actorId: admin.id,
      action: "cancel_referral_reward",
      targetTable: "referral_rewards",
      targetId: id,
    });
    db.settings.updated_at = now();
  });
  revalidatePath("/admin/referrals");
}


// === 회원 영상판매 가격 구간 설정 (셀러 스튜디오) ===========================
export async function updateMemberVideoSalePriceTiersAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  tx((db) => {
    db.settings.member_video_sale_price_tiers = db.settings.member_video_sale_price_tiers.map((t) => ({
      ...t,
      price: wholeNumber(fd.get(`tier_${t.key}_price`) || t.price),
      creator_payout: wholeNumber(fd.get(`tier_${t.key}_creator`) ?? t.creator_payout),
    }));
    db.settings.updated_at = now();
    audit(db, { actorId: admin.id, action: "update_settings", targetTable: "settings", targetId: "member_video_sale_price_tiers" });
  });
  revalidatePath("/admin/settings");
}
