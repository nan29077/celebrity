import { getDb } from "./db";
import { WALLET_TX_TYPE_LABELS } from "./labels";
import type { AdCampaign, Database, ReferralReward, SocialPlatform, WalletTransaction } from "./schema";

// ===========================================================================
// 읽기 전용 조회 헬퍼 (서버 컴포넌트에서 사용)
// ===========================================================================

export function nameOf(db: Database, userId: string | null): string {
  if (!userId) return "-";
  return db.profiles.find((p) => p.id === userId)?.name ?? "(알수없음)";
}

export function categoryName(db: Database, id: string | null): string {
  if (!id) return "-";
  return db.categories.find((c) => c.id === id)?.name ?? "-";
}

/** 캠페인에 실제로 쓴 예산의 거래. 반려하거나 남아서 돌려받은 금액(+)도 함께 준다. */
export const adSpend = (db: Database) => db.point_transactions.filter((t) => t.campaign_id && (t.type === "spend" || t.type === "refund"));

/** 크리에이터가 수익으로 영상을 산 거래. 예전에는 adjustment로 남겼다. */
export const isPurchase = (t: WalletTransaction) => t.type === "market_purchase" || (t.type === "adjustment" && !!t.memo?.startsWith("영상 구매"));

/** 지갑 거래의 이름 */
export const walletTxLabel = (t: WalletTransaction) => WALLET_TX_TYPE_LABELS[isPurchase(t) ? "market_purchase" : t.type] ?? t.type;

export function adminStats() {
  const db = getDb();
  const members = db.profiles.filter((p) => p.role === "creator" || p.role === "buyer");
  const sum = (rows: { amount: number }[]) => rows.reduce((s, t) => s + t.amount, 0);
  // 충전을 환불하면 adjustment로 빠진다.
  const totalPointCharged = sum(db.point_transactions.filter((t) => t.type === "charge" || t.type === "adjustment"));
  const totalAdSpend = -sum(adSpend(db));
  // 취소된 수당, 출금, 영상 구매는 번 돈이 아니다. 판매가 환불된 금액은 뺀다.
  const creatorEarnings = sum(db.wallet_transactions.filter((t) => t.status !== "cancelled" && t.type !== "payout" && !isPurchase(t)));
  // 출금할 수 있는 수익과 신청을 받아 아직 보내지 않은 금액
  const pendingPayout = db.wallets.reduce((s, w) => s + w.available_balance, 0)
    + sum(db.payout_requests.filter((p) => p.status === "requested" || p.status === "approved"));
  const totalPayments = db.payments
    .filter((p) => p.status === "paid")
    .reduce((s, p) => s + p.amount, 0);

  return {
    totalMembers: members.length,
    creators: members.filter((p) => p.role === "creator").length,
    buyers: members.filter((p) => p.role === "buyer").length,
    totalPayments,
    totalPointCharged,
    totalAdSpend,
    creatorEarnings,
    pendingPayout,
    videosForSale: db.videos.filter((v) => v.status === "available").length,
    activeCampaigns: db.ad_campaigns.filter((c) =>
      ["published", "recruiting", "in_progress", "submitted"].includes(c.status)
    ).length,
  };
}

// 캠페인 예상 비용 계산 (서버 기준, 4.5/5.5)
export interface CampaignCostInput {
  campaign_type: string;
  platforms: SocialPlatform[];
  distribution_count: number;
  /** 영상제작 건수 (create_and_distribute / create_only). 미지정 시 distribution_count로 하위호환 */
  video_production_count?: number;
  /** 영상 길이 구간 키 (15s|30s|60s|90s). 지정 시 해당 구간의 광고주 청구단가로 제작비 산정 */
  video_duration_tier?: string | null;
}

/** 영상 길이 구간(키)별 광고주 청구단가. 구간 미지정 시 extra_creation_advertiser_charge로 폴백 */
export function advertiserVideoCharge(db: Database, tierKey?: string | null): number {
  const tier = (db.settings.video_pricing_tiers ?? []).find((t) => t.key === tierKey);
  if (tier && typeof tier.advertiser_charge === "number") return tier.advertiser_charge;
  return db.settings.extra_creation_advertiser_charge;
}

/** 영상 길이 구간(키)별 크리에이터 제작 단가(지급액). 미지정 시 extra_creation_creator_payout로 폴백 */
export function creatorVideoPayout(db: Database, tierKey?: string | null): number {
  const tier = (db.settings.video_pricing_tiers ?? []).find((t) => t.key === tierKey);
  if (tier && typeof tier.amount === "number") return tier.amount;
  return db.settings.extra_creation_creator_payout;
}

/** 캠페인 플랫폼 기준 배포 1건당 크리에이터 지급액(평균) */
export function creatorDeployPayout(db: Database, platforms: SocialPlatform[]): number {
  const rates = db.settings.distribution_rates.filter((r) => platforms.includes(r.platform));
  if (rates.length === 0) return 0;
  return Math.round(rates.reduce((s, r) => s + r.creator_payout, 0) / rates.length);
}

/**
 * 참여 1건을 마치면 크리에이터가 받는 금액. 등록할 때 정한 금액을 끝까지 지킨다.
 * 단가 정책을 바꿔도 이미 모집한 캠페인의 약속과 예산은 달라지지 않는다.
 */
export function campaignPayouts(db: Database, campaign: Pick<AdCampaign, "platforms" | "video_duration_tier" | "unit_payouts">) {
  return campaign.unit_payouts ?? {
    deploy: creatorDeployPayout(db, campaign.platforms),
    video: creatorVideoPayout(db, campaign.video_duration_tier),
  };
}

/** 단가 정책을 바꾸기 전에 부른다. 단가를 저장하지 않던 예전 캠페인에 지금 단가를 남긴다. */
export function keepCampaignPrices(db: Database): void {
  for (const c of db.ad_campaigns) {
    if (["completed", "rejected", "cancelled"].includes(c.status)) continue;
    c.unit_payouts ??= campaignPayouts(db, c);
    if (!c.unit_costs) {
      const cost = computeCampaignCost(db, c);
      c.unit_costs = { deploy: cost.perDist, video: cost.perCreation };
    }
  }
}

export function computeCampaignCost(db: Database, input: CampaignCostInput) {
  const deployCount = Math.max(0, Math.floor(input.distribution_count));
  const videoProdCount = Math.max(
    0,
    Math.floor(input.video_production_count ?? (input.campaign_type === "create_only" ? deployCount : 0))
  );
  const rates = db.settings.distribution_rates.filter((r) =>
    input.platforms.includes(r.platform)
  );
  const perDist =
    rates.length > 0
      ? Math.round(rates.reduce((s, r) => s + r.advertiser_charge, 0) / rates.length)
      : 0;
  // 영상제작 단가: 길이 구간이 지정되면 해당 구간 광고주 청구단가, 아니면 기존 플랫 단가
  const extra = advertiserVideoCharge(db, input.video_duration_tier);

  let distributionCost = 0;
  let creationCost = 0;

  if (input.campaign_type === "create_only") {
    // 단순 제작: 배포 없음, video_production_count = 제작 영상 수
    creationCost = extra * videoProdCount;
  } else {
    distributionCost = perDist * deployCount;
    if (input.campaign_type === "create_and_distribute") {
      // 영상제작 건수가 별도로 지정된 경우 그 값 사용, 없으면 배포 건수로 호환
      const effectiveVideoProdCount = input.video_production_count != null ? videoProdCount : deployCount;
      creationCost = extra * effectiveVideoProdCount;
    }
  }
  return {
    perDist,
    perCreation: extra,
    distributionCost,
    creationCost,
    total: distributionCost + creationCost,
  };
}

/** 한 회원의 가입 수당과 멤버십 수당을 합쳐 보여 준다. 취소한 수당은 다른 수당이 없을 때만 남긴다. */
export function mergeRewards(rewards: ReferralReward[]): Pick<ReferralReward, "amount" | "status"> | undefined {
  const valid = rewards.filter((r) => r.status !== "CANCELLED");
  const shown = valid.length ? valid : rewards;
  if (!shown.length) return undefined;
  return {
    amount: shown.reduce((sum, r) => sum + r.amount, 0),
    status: shown.find((r) => r.status === "PENDING")?.status ?? shown[0].status,
  };
}
