"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tx } from "../db";
import { requirePartner, requireRole, requireAdmin } from "../auth";
import { genId } from "../crypto";
import {
  addPointTx,
  audit,
  createAdvertiserCommission,
  ensurePointWallet,
  cancelWalletTx,
} from "../services";
import { campaignPayouts, computeCampaignCost } from "../queries";
import { reviewParticipation } from "../review-participation";
import { cancelParticipation, completeCampaign, joinCampaign, submitWork } from "../participation";
import { formatDate } from "../date";
import { isWebUrl } from "../input";
import { PLATFORM_LABELS, type AdCampaign, type CampaignType, type SocialPlatform } from "../schema";
import type { ActionState } from "@/components/form";

const now = () => new Date().toISOString();

// === ADMIN: 광고 등록 + 포인트 차감 (5.5) ======================
const campaignSchema = z.object({
  title: z.string().min(1, "캠페인 제목을 입력하세요."),
  description: z.string().default(""),
  campaign_type: z.enum([
    "create_and_distribute",
    "distribute_own_video",
    "distribute_existing_video",
    "create_only",
  ]),
  category_id: z.string().optional(),
  distribution_count: z.coerce.number().int().min(0).default(0),
  video_production_count: z.coerce.number().int().min(0).default(0),
  target_keywords: z.string().optional(),
  reference_links: z.string().optional(),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  uploaded_video_url: z.string().optional(),
  // 파일 첨부
  attachment_file_data: z.string().optional(),
  attachment_file_name: z.string().optional(),
  attachment_file_type: z.string().optional(),
  // 영상 제작 브리프
  brief_product_name: z.string().optional(),
  brief_product_detail: z.string().optional(),
  brief_youtube_category: z.string().optional(),
  brief_instagram_category: z.string().optional(),
  brief_tiktok_category: z.string().optional(),
  brief_tone: z.string().optional(),
  brief_style: z.string().optional(),
  brief_target_audience: z.string().optional(),
  brief_key_messages: z.string().optional(),
  brief_avoid: z.string().optional(),
  brief_hashtags: z.string().optional(),
  // 브랜드 정보
  brand_name: z.string().optional(),
  industry: z.string().optional(),
  website_url: z.string().optional(),
  // 크리에이터 자격
  creator_min_followers: z.string().optional(),
  creator_gender: z.string().optional(),
  creator_age_group: z.string().optional(),
  creator_requirements: z.string().optional(),
  // 브랜드 세이프티
  brand_forbidden_words: z.string().optional(),
  brand_no_competitor: z.coerce.boolean().optional(),
  brand_no_adult: z.coerce.boolean().optional(),
  brand_no_violence: z.coerce.boolean().optional(),
  brand_no_politics: z.coerce.boolean().optional(),
  // 성과 추적
  utm_link: z.string().optional(),
  promo_code: z.string().optional(),
  kpi_goals: z.string().optional(),
  // 약관 동의
  terms_agreed: z.coerce.boolean().optional(),
  brief_facebook_category: z.string().optional(),
  // 영상 길이 구간 (15s|30s|60s|90s)
  video_duration_tier: z.string().optional(),
});

export async function createCampaignAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const user = await requireAdmin();
  const platforms = [...new Set(fd.getAll("platforms").map(String))].filter((p) => p in PLATFORM_LABELS) as SocialPlatform[];
  if (platforms.length === 0) {
    return { ok: false, message: "플랫폼을 1개 이상 선택하세요." };
  }
  // 플랫폼별 배포 건수 읽기
  const platformDistributions: Partial<Record<SocialPlatform, number>> = {};
  for (const p of platforms) {
    const val = fd.get(`platform_distribution_${p}`);
    if (val !== null && val !== "") platformDistributions[p] = Math.max(0, Math.floor(Number(val)) || 0);
  }

  const parsed = campaignSchema.safeParse({
    title: fd.get("title"),
    description: fd.get("description") ?? "",
    campaign_type: fd.get("campaign_type"),
    category_id: fd.get("category_id") || undefined,
    distribution_count: fd.get("distribution_count"),
    video_production_count: fd.get("video_production_count"),
    target_keywords: fd.get("target_keywords") || undefined,
    reference_links: fd.get("reference_links") || undefined,
    start_date: fd.get("start_date") || undefined,
    end_date: fd.get("end_date") || undefined,
    uploaded_video_url: fd.get("uploaded_video_url") || undefined,
    attachment_file_data: fd.get("attachment_file_data") || undefined,
    attachment_file_name: fd.get("attachment_file_name") || undefined,
    attachment_file_type: fd.get("attachment_file_type") || undefined,
    brief_product_name: fd.get("brief_product_name") || undefined,
    brief_product_detail: fd.get("brief_product_detail") || undefined,
    brief_youtube_category: fd.get("brief_youtube_category") || undefined,
    brief_instagram_category: fd.get("brief_instagram_category") || undefined,
    brief_tiktok_category: fd.get("brief_tiktok_category") || undefined,
    brief_tone: fd.get("brief_tone") || undefined,
    brief_style: fd.get("brief_style") || undefined,
    brief_target_audience: fd.get("brief_target_audience") || undefined,
    brief_key_messages: fd.get("brief_key_messages") || undefined,
    brief_avoid: fd.get("brief_avoid") || undefined,
    brief_hashtags: fd.get("brief_hashtags") || undefined,
    brand_name: fd.get("brand_name") || undefined,
    industry: fd.get("industry") || undefined,
    website_url: fd.get("website_url") || undefined,
    creator_min_followers: fd.get("creator_min_followers") || undefined,
    creator_gender: fd.get("creator_gender") || undefined,
    creator_age_group: fd.get("creator_age_group") || undefined,
    creator_requirements: fd.get("creator_requirements") || undefined,
    brand_forbidden_words: fd.get("brand_forbidden_words") || undefined,
    brand_no_competitor: fd.get("brand_no_competitor") === "on" || undefined,
    brand_no_adult: fd.get("brand_no_adult") === "on" || undefined,
    brand_no_violence: fd.get("brand_no_violence") === "on" || undefined,
    brand_no_politics: fd.get("brand_no_politics") === "on" || undefined,
    utm_link: fd.get("utm_link") || undefined,
    promo_code: fd.get("promo_code") || undefined,
    kpi_goals: fd.get("kpi_goals") || undefined,
    terms_agreed: fd.get("terms_agreed") === "on" || undefined,
    brief_facebook_category: fd.get("brief_facebook_category") || undefined,
    video_duration_tier: fd.get("video_duration_tier") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { ok: false, message: "입력값을 확인하세요.", fieldErrors };
  }
  const d = parsed.data;
  const ctype = d.campaign_type as CampaignType;
  const today = formatDate(Date.now());
  if (d.start_date && d.start_date < today) return { ok: false, message: "시작 희망일은 오늘 이후로 선택하세요." };
  if (d.end_date && d.end_date < (d.start_date || today)) return { ok: false, message: "종료 희망일은 시작 희망일 이후로 선택하세요." };
  // 건수가 0이면 비용 0원으로 등록되고 아무도 참여할 수 없다.
  if (ctype !== "create_only" && d.distribution_count < 1) return { ok: false, message: "배포 건수를 1건 이상 입력하세요." };
  if ((ctype === "create_only" || ctype === "create_and_distribute") && d.video_production_count < 1) {
    return { ok: false, message: "영상 제작 건수를 1건 이상 입력하세요." };
  }
  const videoRequired = ctype === "create_and_distribute" || ctype === "create_only";

  // 관리자 직접 등록 영상(1~N개) 수집 — distribute_own_video / distribute_existing_video
  // 폼에서 pool_video_count + pool_video_{i}_(url|file_data|file_name|file_type) 전송
  type PoolVideoInput = { url: string; file_data: string; file_name: string; file_type: string };
  const poolVideos: PoolVideoInput[] = [];
  if (ctype === "distribute_own_video" || ctype === "distribute_existing_video") {
    const cnt = Math.max(0, Number(fd.get("pool_video_count") ?? 0));
    for (let i = 0; i < cnt; i++) {
      const url = String(fd.get(`pool_video_${i}_url`) ?? "").trim();
      const fileData = String(fd.get(`pool_video_${i}_file_data`) ?? "").trim();
      const fileName = String(fd.get(`pool_video_${i}_file_name`) ?? "").trim();
      const fileType = String(fd.get(`pool_video_${i}_file_type`) ?? "").trim();
      if (url || fileData) poolVideos.push({ url, file_data: fileData, file_name: fileName, file_type: fileType });
    }
    // 레거시 단일 입력 폴백 (uploaded_video_url) — 멀티 입력이 없을 때만
    if (poolVideos.length === 0 && d.uploaded_video_url) {
      poolVideos.push({ url: d.uploaded_video_url, file_data: "", file_name: "", file_type: "" });
    }
    if (poolVideos.some((v) => (v.url && !isWebUrl(v.url)) || (v.file_data && !v.file_data.startsWith("data:video/")))) {
      return { ok: false, message: "배포할 영상은 http 또는 https 주소이거나 영상 파일이어야 합니다." };
    }
    // 영상이 없으면 예산만 쓰고 아무도 배포를 신청할 수 없다.
    if (poolVideos.length === 0) return { ok: false, message: "배포할 영상을 1개 이상 등록하세요." };
    // 배포 건수(N)를 초과하는 영상은 잘라낸다 (영상은 1~N개)
    if (d.distribution_count > 0 && poolVideos.length > d.distribution_count) {
      poolVideos.length = d.distribution_count;
    }
  }

  let outcome: ActionState = { ok: false };
  let needCharge = false;
  tx((db) => {
    // 비용은 서버에서 계산 (클라이언트 금액 신뢰 금지)
    const estimate = computeCampaignCost(db, {
      campaign_type: ctype,
      platforms,
      distribution_count: d.distribution_count,
      video_production_count: d.video_production_count,
      video_duration_tier: d.video_duration_tier ?? null,
    });
    const cost = estimate.total;

    const pw = ensurePointWallet(db, user.id);
    if (pw.point_balance < cost) {
      needCharge = true;
      outcome = { ok: false, message: "포인트가 부족합니다. 충전 페이지로 이동합니다." };
      return;
    }

    const campaign: AdCampaign = {
      id: genId(),
      advertiser_id: user.id,
      title: d.title,
      description: d.description ?? "",
      campaign_type: ctype,
      platforms,
      category_id: d.category_id ?? null,
      video_required: videoRequired,
      uploaded_video_url: d.uploaded_video_url ?? null,
      distribution_count: d.distribution_count,
      target_keywords: d.target_keywords ?? null,
      reference_links: d.reference_links ?? null,
      start_date: d.start_date ?? null,
      end_date: d.end_date ?? null,
      total_cost: cost,
      unit_costs: { deploy: estimate.perDist, video: estimate.perCreation },
      unit_payouts: campaignPayouts(db, { platforms, video_duration_tier: d.video_duration_tier ?? null }),
      point_spent: cost,
      status: "admin_review", // 포인트 차감 후 관리자 승인 대기
      admin_memo: null,
      created_at: now(),
      updated_at: now(),
      approved_at: null,
      published_at: null,
      brief_product_name: d.brief_product_name ?? null,
      brief_product_detail: d.brief_product_detail ?? null,
      brief_youtube_category: d.brief_youtube_category ?? null,
      brief_instagram_category: d.brief_instagram_category ?? null,
      brief_tiktok_category: d.brief_tiktok_category ?? null,
      brief_tone: d.brief_tone ?? null,
      brief_style: d.brief_style ?? null,
      brief_target_audience: d.brief_target_audience ?? null,
      brief_key_messages: d.brief_key_messages ?? null,
      brief_avoid: d.brief_avoid ?? null,
      brief_hashtags: d.brief_hashtags ?? null,
      attachment_file_data: d.attachment_file_data ?? null,
      attachment_file_name: d.attachment_file_name ?? null,
      attachment_file_type: d.attachment_file_type ?? null,
      platform_distributions: d.distribution_count > 0 && Object.keys(platformDistributions).length > 0 ? platformDistributions : undefined,
      brand_name: d.brand_name ?? null,
      industry: d.industry ?? null,
      website_url: d.website_url ?? null,
      creator_min_followers: d.creator_min_followers ?? null,
      creator_gender: d.creator_gender ?? null,
      creator_age_group: d.creator_age_group ?? null,
      creator_requirements: d.creator_requirements ?? null,
      brand_forbidden_words: d.brand_forbidden_words ?? null,
      brand_no_competitor: d.brand_no_competitor ?? false,
      brand_no_adult: d.brand_no_adult ?? true,
      brand_no_violence: d.brand_no_violence ?? true,
      brand_no_politics: d.brand_no_politics ?? false,
      utm_link: d.utm_link ?? null,
      promo_code: d.promo_code ?? null,
      kpi_goals: d.kpi_goals ?? null,
      terms_agreed: d.terms_agreed ?? false,
      brief_facebook_category: d.brief_facebook_category ?? null,
      video_production_count: d.video_production_count ?? 0,
      video_duration_tier: d.video_duration_tier ?? null,
    };
    db.ad_campaigns.push(campaign);

    // 관리자 직접 등록 영상을 배포 풀(campaign_videos)에 생성 (1인 1영상 배타 분배 대상)
    if (poolVideos.length > 0) {
      if (!db.campaign_videos) db.campaign_videos = [];
      for (const pv of poolVideos) {
        db.campaign_videos.push({
          id: genId(),
          campaign_id: campaign.id,
          source: "advertiser_uploaded",
          title: null,
          video_url: pv.url || null,
          file_data: pv.file_data || null,
          file_name: pv.file_name || null,
          file_type: pv.file_type || null,
          source_participation_id: null,
          produced_by_creator_id: null,
          status: "unassigned",
          assigned_creator_id: null,
          assigned_participation_id: null,
          assigned_at: null,
          downloaded_at: null,
          distributed_at: null,
          created_at: now(),
          updated_at: now(),
        });
      }
    }

    // 포인트 차감 (ledger)
    addPointTx(db, {
      advertiserId: user.id,
      type: "spend",
      amount: -cost,
      campaignId: campaign.id,
      memo: `캠페인 결제: ${campaign.title}`,
    });

    audit(db, { actorId: user.id, action: "create_campaign", targetTable: "ad_campaigns", targetId: campaign.id });
    outcome = { ok: true, message: "캠페인이 접수되어 관리자 승인 대기 중입니다." };
  });

  if (needCharge) redirect("/admin/campaigns/budget?error=insufficient");
  if (outcome.ok) {
    revalidatePath("/admin/campaigns", "layout");
    redirect("/admin/campaigns");
  }
  return outcome;
}

// === ADMIN: 캠페인 승인(노출)/반려 ====================================
export async function reviewCampaignAction(fd: FormData): Promise<void> {
  const user = await requireRole("admin");
  const id = String(fd.get("campaign_id") || "");
  const decision = String(fd.get("decision") || ""); // publish | reject
  const memo = String(fd.get("admin_memo") || fd.get("reason") || "").trim().slice(0, 500);
  tx((db) => {
    const c = db.ad_campaigns.find((x) => x.id === id);
    if (!c || c.status !== "admin_review") return;
    if (decision === "publish") {
      c.status = "recruiting";
      c.approved_at = now();
      c.published_at = now();
      c.admin_memo = memo || null;
    } else if (decision === "reject") {
      c.status = "rejected";
      c.admin_memo = memo || null;
      // 포인트 환불
      addPointTx(db, {
        advertiserId: c.advertiser_id,
        type: "refund",
        amount: c.point_spent,
        campaignId: c.id,
        memo: `캠페인 반려 환불: ${c.title}`,
      });
      // 생성된 pending 수수료 취소 (지급 대기 잔액도 함께 줄인다)
      db.wallet_transactions
        .filter((t) => t.related_id === c.id && t.type === "advertiser_commission" && t.status === "pending")
        .forEach((t) => cancelWalletTx(db, t.id));
    }
    c.updated_at = now();
    audit(db, { actorId: user.id, action: `campaign_${decision}`, targetTable: "ad_campaigns", targetId: id });
  });
  revalidatePath("/admin/campaigns", "layout");
}

// ---------------------------------------------------------------------------
// [정리 완료] 레거시 캠페인 흐름(campaign_applications / campaign_deliveries)
// 기반 액션은 제거되었다. 캠페인 참여·제출·심사는 모두
// campaign_participations / campaign_videos 단일 모델을 사용한다.
//   신청  : joinParticipationAction
//   제출  : submitParticipationWorkAction
//   심사  : reviewParticipationAction
// ---------------------------------------------------------------------------

// === ADMIN: 캠페인 완료 처리 (잔여 예산 환불) ============================
export async function completeCampaignAction(fd: FormData): Promise<void> {
  const user = await requireRole("admin");
  const id = String(fd.get("campaign_id") || "");
  const error = tx((db) => {
    const reason = completeCampaign(db, user, id);
    if (reason) return reason;
    const c = db.ad_campaigns.find((x) => x.id === id)!;
    // 이전 대행사의 미정산 캠페인에만 기존 약정을 적용한다.
    if (db.profiles.some(p => p.id === c.advertiser_id && p.role === "advertiser") && db.settings.advertiser_commission_basis === "campaign_completed") {
      createAdvertiserCommission(db, {
        agencyId: c.advertiser_id,
        baseAmount: c.total_cost - (c.point_refunded ?? 0),
        campaignId: c.id,
        memo: `캠페인 완료 금액 기준 수수료: ${c.title}`,
      });
    }
    return null;
  });
  revalidatePath("/admin/campaigns", "layout");
  revalidatePath("/creator/campaigns", "layout");
  if (error) redirect("/admin/campaigns?error=" + encodeURIComponent(error));
}

// === 참여 취소 (크리에이터 본인 / 최고관리자) ============================
export async function cancelParticipationAction(fd: FormData): Promise<void> {
  const user = await requireRole("creator", "admin");
  tx((db) => cancelParticipation(db, user, String(fd.get("participation_id") || "")));
  revalidatePath("/admin/campaigns", "layout");
  revalidatePath("/creator/campaigns", "layout");
}

// === CREATOR: 캠페인 찜하기 / 해제 ======================================
export async function toggleCampaignWishAction(campaignId: string): Promise<boolean> {
  const user = await requirePartner();
  const wished = tx((db) => {
    const list = (db.campaign_wishes ??= []);
    const index = list.findIndex((w) => w.creator_id === user.id && w.campaign_id === campaignId);
    if (index >= 0) {
      list.splice(index, 1);
      return false;
    }
    if (!db.ad_campaigns.some((c) => c.id === campaignId && ["recruiting", "published", "in_progress"].includes(c.status))) return false;
    list.push({ id: genId(), creator_id: user.id, campaign_id: campaignId, created_at: now() });
    return true;
  });
  revalidatePath("/creator/campaigns", "layout");
  revalidatePath("/admin/campaigns", "layout");
  return wished;
}

// === CREATOR: 참여 신청 (participation_type 포함) =======================
export async function joinParticipationAction(fd: FormData): Promise<ActionState> {
  const user = await requirePartner();
  const result = tx((db) => joinCampaign(db, user, String(fd.get("campaign_id") || ""), fd.get("participation_type") ?? "deploy"));
  revalidatePath("/creator/campaigns", "layout");
  return result.ok ? { ok: true, message: "참여 신청이 완료되었습니다." } : { ok: false, message: result.message };
}

// === ADMIN: 참여 다단계 승인/반려 ============================
export async function reviewParticipationAction(fd: FormData): Promise<void> {
  const user = await requireAdmin();
  const participationId = String(fd.get("participation_id") || "");
  const decision = String(fd.get("decision") || ""); // approve | reject
  const reason = String(fd.get("reason") || "");
  const result = reviewParticipation(user, participationId, String(fd.get("expected_status") || ""), decision, reason);
  revalidatePath("/admin/campaigns", "layout");
  revalidatePath("/creator/campaigns", "layout");
  if (!result.ok) redirect("/admin/campaigns?error=" + encodeURIComponent(result.message));
}

export async function submitParticipationWorkAction(fd: FormData): Promise<ActionState> {
  const user = await requirePartner();
  const id = String(fd.get("participation_id") || "");
  const result = tx((db) => submitWork(db, user, (p) => p.id === id, {
    link: fd.get("deploy_link") || fd.get("video_url"),
    note: fd.get("note"),
  }));
  revalidatePath("/creator/campaigns", "layout");
  return result.ok ? { ok: true, message: "제출이 완료되었습니다. 검토를 기다려 주세요." } : { ok: false, message: result.message };
}
