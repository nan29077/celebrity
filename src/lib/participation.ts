import { genId } from "./crypto";
import { allocateVideoForParticipation, hasVideoPool, isDistributionUnlocked, releaseVideo } from "./distribution";
import { isWebUrl } from "./input";
import { addPointTx, audit, notify } from "./services";
import { computeCampaignCost } from "./queries";
import { WORK_DAYS, canCancel, canSubmitWork, countsAsEntry, typeOf } from "./participation-rules";
import type { AdCampaign, CampaignParticipation, CampaignVideo, Database, ParticipationType, Profile, StoryBrief } from "./schema";

// ===========================================================================
// 캠페인 참여 규칙. 서버 액션과 API가 같은 검사를 거치도록 한곳에 둔다.
// 모두 tx() 안에서 호출한다.
// ===========================================================================

const now = () => new Date().toISOString();
const OPEN_STATUSES = ["recruiting", "published", "in_progress"];

/** 지금부터 계산한 제출 기한 */
export const workDue = () => new Date(Date.now() + WORK_DAYS * 86_400_000).toISOString();

type Failure = { ok: false; status: number; message: string };
const fail = (status: number, message: string): Failure => ({ ok: false, status, message });

/** 등록할 때 비용을 낸 건수. 0이면 제한 없음(건수를 저장하지 않던 이전 캠페인). */
export function slotLimit(campaign: AdCampaign, type: ParticipationType): number {
  return type === "deploy" ? campaign.distribution_count ?? 0 : campaign.video_production_count ?? 0;
}

/** 선발되어 자리를 차지하고 있는 인원 */
export function selectedCount(db: Database, campaign: AdCampaign, type: ParticipationType): number {
  return (db.campaign_participations ?? []).filter((p) =>
    p.campaign_id === campaign.id && typeOf(p) === type && p.status !== "applied" && countsAsEntry(p)
  ).length;
}

export function isSlotFull(db: Database, campaign: AdCampaign, type: ParticipationType): boolean {
  const limit = slotLimit(campaign, type);
  return limit > 0 && selectedCount(db, campaign, type) >= limit;
}

export function joinCampaign(
  db: Database,
  creator: Profile,
  campaignId: string,
  type: unknown
): { ok: true; participation: CampaignParticipation; video?: CampaignVideo } | Failure {
  if (type !== "deploy" && type !== "video_production") return fail(400, "참여 유형을 확인해 주세요.");
  const campaign = db.ad_campaigns.find((c) => c.id === campaignId);
  if (!campaign) return fail(404, "캠페인을 찾을 수 없습니다.");
  if (!OPEN_STATUSES.includes(campaign.status)) return fail(409, "지금은 참여할 수 없는 캠페인입니다.");
  if (slotLimit(campaign, type) <= 0) return fail(400, "이 캠페인에서 모집하지 않는 참여 유형입니다.");

  expireParticipations(db);
  db.campaign_participations ??= [];
  const entries = db.campaign_participations.filter((p) => p.campaign_id === campaignId && p.status !== "cancelled");
  if (entries.some((p) => p.creator_id === creator.id && typeOf(p) === type)) {
    return fail(400, "이미 해당 유형으로 참여 신청했습니다.");
  }
  if (campaign.participation_limit && entries.filter(countsAsEntry).length >= campaign.participation_limit) {
    return fail(400, "참여 인원이 마감되었습니다.");
  }
  if (isSlotFull(db, campaign, type)) return fail(400, "모집이 마감되었습니다.");

  // 영상 풀을 쓰는 배포는 신청과 동시에 영상 1개를 나눠 주므로 바로 선발 상태가 된다.
  const pooled = type === "deploy" && hasVideoPool(campaign);
  if (pooled && !isDistributionUnlocked(db, campaign)) {
    return fail(400, "아직 영상 제작·승인이 완료되지 않아 배포를 신청할 수 없습니다.");
  }
  const participation: CampaignParticipation = {
    id: genId(),
    campaign_id: campaignId,
    creator_id: creator.id,
    status: pooled ? "accepted" : "applied",
    participation_type: type,
    due_at: pooled ? workDue() : null,
    applied_at: now(),
    updated_at: now(),
  };
  let video: CampaignVideo | undefined;
  if (pooled) {
    const allocated = allocateVideoForParticipation(db, campaign, creator.id, participation.id);
    if (!allocated.ok) return fail(400, "배포 가능한 영상이 모두 소진되었습니다.");
    video = allocated.video;
  }
  db.campaign_participations.push(participation);
  audit(db, { actorId: creator.id, action: "join_participation", targetTable: "campaign_participations", targetId: participation.id });
  return { ok: true, participation, video };
}

function closeParticipation(db: Database, p: CampaignParticipation, reason: string, actorId: string | null) {
  p.status = "cancelled";
  p.rejection_reason = reason;
  p.due_at = null;
  p.updated_at = now();
  releaseVideo(db, p.id);
  // 본인이 취소한 참여는 알리지 않는다.
  if (actorId !== p.creator_id) {
    const title = db.ad_campaigns.find((c) => c.id === p.campaign_id)?.title ?? "캠페인";
    notify(db, p.creator_id, `[${title}] ${reason}`, "/creator/campaigns?tab=my");
  }
  audit(db, { actorId, action: "cancel_participation", targetTable: "campaign_participations", targetId: p.id, after: { reason } });
}

/** 제출 기한이 지난 참여를 정리해 자리와 배정한 영상을 다른 크리에이터에게 돌린다. 저장할 때마다 함께 실행한다. */
export function expireParticipations(db: Database): void {
  for (const p of db.campaign_participations ?? []) {
    if (!canSubmitWork(p)) continue;
    // 기한이 없던 예전 참여는 지금부터 기한을 준다.
    if (!p.due_at) p.due_at = workDue();
    else if (Date.parse(p.due_at) < Date.now()) closeParticipation(db, p, "제출 기한이 지나 참여가 취소되었습니다.", null);
  }
}

/** 크리에이터 본인 또는 최고관리자가 결과물 제출 전 참여를 취소한다. */
export function cancelParticipation(db: Database, actor: Profile, id: string): boolean {
  const p = (db.campaign_participations ?? []).find((x) => x.id === id);
  if (!p || !canCancel(p) || (actor.role !== "admin" && p.creator_id !== actor.id)) return false;
  closeParticipation(db, p, actor.role === "admin" ? "운영팀이 참여를 취소했습니다." : "크리에이터가 참여를 취소했습니다.", actor.id);
  return true;
}

/** 지금 완료하면 돌려줄 잔여 예산. 지급을 마친 건수의 비용만 뺀다. */
export function unspentBudget(db: Database, campaign: AdCampaign): number {
  if (campaign.point_spent <= 0) return 0;
  const cost = computeCampaignCost(db, {
    campaign_type: campaign.campaign_type,
    platforms: campaign.platforms,
    distribution_count: campaign.distribution_count,
    video_production_count: campaign.video_production_count,
    video_duration_tier: campaign.video_duration_tier,
  });
  const unit = campaign.unit_costs ?? { deploy: cost.perDist, video: cost.perCreation };
  const paid = (db.campaign_participations ?? []).filter((p) => p.campaign_id === campaign.id && p.status === "completed");
  const videos = paid.filter((p) => typeOf(p) === "video_production").length;
  const used = (paid.length - videos) * unit.deploy + videos * unit.video;
  return Math.max(0, campaign.point_spent - used);
}

/** 캠페인을 마치고 남은 예산을 돌려준다. 검수나 지급을 기다리는 결과물이 있으면 마칠 수 없다. */
export function completeCampaign(db: Database, admin: Profile, id: string): string | null {
  const campaign = db.ad_campaigns.find((c) => c.id === id);
  if (!campaign || !["recruiting", "published", "in_progress", "submitted"].includes(campaign.status)) return "완료할 수 없는 캠페인입니다.";
  const entries = (db.campaign_participations ?? []).filter((p) => p.campaign_id === id);
  if (entries.some((p) => ["video_submitted", "deploy_submitted", "deploy_approved", "video_approved"].includes(p.status))) {
    return "검수나 지급을 기다리는 결과물이 있습니다. 먼저 처리한 뒤 완료해 주세요.";
  }
  for (const p of entries) if (canCancel(p)) closeParticipation(db, p, "캠페인이 종료되었습니다.", admin.id);
  const refund = unspentBudget(db, campaign);
  if (refund > 0) {
    addPointTx(db, { advertiserId: campaign.advertiser_id, type: "refund", amount: refund, campaignId: id, memo: `캠페인 잔여 예산 환불: ${campaign.title}` });
    campaign.point_refunded = refund;
  }
  campaign.status = "completed";
  campaign.updated_at = now();
  audit(db, { actorId: admin.id, action: "complete_campaign", targetTable: "ad_campaigns", targetId: id, after: { refund } });
  return null;
}

// 첨부는 DB에 함께 저장된다. 10MB 파일을 base64로 바꾼 길이
const MAX_ATTACHMENT = 14_000_000;

export interface WorkInput {
  link: unknown;
  note?: unknown;
  file?: { data?: unknown; name?: unknown; type?: unknown };
}

export function submitWork(
  db: Database,
  creator: Profile,
  find: (p: CampaignParticipation) => boolean,
  input: WorkInput
): { ok: true; participation: CampaignParticipation } | Failure {
  // 취소한 뒤 다시 신청하면 같은 유형의 참여가 여러 건 남으므로 살아 있는 참여를 먼저 고른다.
  const own = (db.campaign_participations ?? []).filter((x) => x.creator_id === creator.id && find(x));
  const p = own.find((x) => x.status !== "cancelled") ?? own[0];
  if (!p) return fail(404, "참여 기록을 찾을 수 없습니다.");
  if (!canSubmitWork(p)) return fail(409, "지금은 결과물을 제출할 수 없는 상태입니다.");
  if (!isWebUrl(input.link)) return fail(400, "http 또는 https로 시작하는 링크를 입력해 주세요.");
  const note = typeof input.note === "string" && input.note.trim() ? input.note.trim() : undefined;

  if (typeOf(p) === "deploy") {
    p.deploy_link = input.link;
    p.deploy_note = note;
    p.status = "deploy_submitted";
  } else {
    const { data, name, type } = input.file ?? {};
    if (typeof data === "string" && data.length > MAX_ATTACHMENT) return fail(413, "첨부 영상은 10MB 이하만 보낼 수 있습니다. 더 큰 영상은 링크로 제출해 주세요.");
    p.video_url = input.link;
    p.video_note = note;
    if (typeof data === "string" && data.startsWith("data:video/")) {
      p.video_file_data = data;
      p.video_file_name = typeof name === "string" ? name : null;
      p.video_file_type = typeof type === "string" ? type : null;
    }
    p.status = "video_submitted";
  }
  p.rejection_reason = undefined;
  p.due_at = null;
  p.updated_at = now();
  audit(db, { actorId: creator.id, action: "submit_work", targetTable: "campaign_participations", targetId: p.id });
  return { ok: true, participation: p };
}

/** 의뢰한 가족의 이름, 사진, 목소리는 제작을 맡은 크리에이터에게만 보인다. */
export function hidePersonal<T extends StoryBrief>(brief: T): T {
  return { ...brief, requester_name: null, child_photo_url: null, voice_file_url: null, voice_file_name: null, reference_image_urls: [] };
}
