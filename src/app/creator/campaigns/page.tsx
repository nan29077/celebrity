import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader } from "@/components/ui";
import { CreatorCampaignsUI } from "@/components/campaigns/creator-campaigns-ui";
import { creatorDeployPayout, creatorVideoPayout } from "@/lib/queries";
import { displayName } from "@/lib/schema";
import { hidePersonal } from "@/lib/participation";
import { canSubmitWork } from "@/lib/participation-rules";
import { hasVideoPool, isDistributionUnlocked, poolStats, campaignPoolVideos } from "@/lib/distribution";

export const dynamic = "force-dynamic";

export default async function CreatorCampaignsPage(props: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await props.searchParams;
  const user = await requirePartner();
  const db = getDb();

  // 노출할 캠페인 (recruiting/published/in_progress/submitted)
  const selected = new Set((db.campaign_participations ?? [])
    .filter((p) => p.creator_id === user.id && (["video_submitted", "video_approved", "deploy_submitted", "completed"].includes(p.status) || canSubmitWork(p)))
    .map((p) => p.campaign_id));
  const campaigns = db.ad_campaigns
    .filter((c) => ["recruiting", "published", "in_progress", "submitted", "completed"].includes(c.status)
      // 취소되거나 반려된 캠페인도 내가 참여했다면 기록을 남긴다.
      || (db.campaign_participations ?? []).some((p) => p.campaign_id === c.id && p.creator_id === user.id))
    .map((c) => (c.story_brief && !selected.has(c.id) ? { ...c, story_brief: hidePersonal(c.story_brief) } : c));

  // 내 참여 기록
  const myParticipations = (db.campaign_participations ?? []).filter(
    (p) => p.creator_id === user.id
  );

  // 내가 참여한 캠페인들의 댓글을 미리 로드
  const participatedIds = new Set(myParticipations.map((p) => p.campaign_id));
  const allRelevantIds = new Set([
    ...campaigns.map((c) => c.id),
    ...participatedIds,
  ]);

  const initialComments: Record<string, import("@/lib/schema").CampaignComment[]> = {};
  for (const id of allRelevantIds) {
    initialComments[id] = (db.campaign_comments ?? []).filter(
      (c) => c.campaign_id === id
    );
  }

  // 1:1 DM 메시지 (participation_id -> messages)
  const allDMs = db.campaign_direct_messages ?? [];
  const initialDirectMessages: Record<string, import("@/lib/schema").CampaignDirectMessage[]> = {};
  for (const p of myParticipations) {
    initialDirectMessages[p.id] = allDMs.filter(
      (m) => m.participation_id === p.id
    );
  }

  // 캠페인별 참여 인원 수 집계
  const participationCounts: Record<string, number> = {};
  for (const p of (db.campaign_participations ?? [])) {
    if (p.status === "cancelled") continue;
    participationCounts[p.campaign_id] = (participationCounts[p.campaign_id] ?? 0) + 1;
  }

  // 캠페인별 건당 예상 수익 (최고관리자 정책설정의 크리에이터 지급액 기준)
  const expectedRewards: Record<string, { deploy: number; video: number }> = {};
  for (const c of campaigns) {
    expectedRewards[c.id] = {
      deploy: creatorDeployPayout(db, c.platforms),
      video: creatorVideoPayout(db, c.video_duration_tier),
    };
  }

  // ── 배포 영상 풀 정보 (순차 게이트 + 분배/소진 + 내 분배 영상) ──────────
  const distributionInfo: Record<
    string,
    { pool: boolean; unlocked: boolean; remaining: number; total: number }
  > = {};
  for (const c of campaigns) {
    const pool = hasVideoPool(c);
    const stats = poolStats(db, c.id);
    distributionInfo[c.id] = {
      pool,
      unlocked: isDistributionUnlocked(db, c),
      remaining: stats.unassigned,
      total: stats.total,
    };
  }
  // 내 배포 참여에 분배된 영상 (participation_id -> 영상 정보)
  const myAssignedVideos: Record<
    string,
    { id: string; url: string | null; file_data: string | null; file_name: string | null; status: string }
  > = {};
  for (const p of myParticipations) {
    if ((p.participation_type ?? "deploy") !== "deploy") continue;
    const v = campaignPoolVideos(db, p.campaign_id).find((x) => x.assigned_participation_id === p.id);
    if (v) {
      myAssignedVideos[p.id] = {
        id: v.id,
        url: v.video_url,
        file_data: v.file_data,
        file_name: v.file_name,
        status: v.status,
      };
    }
  }

  return (
    <div>
      <PageHeader
        title="캠페인"
        description="브랜드 캠페인과 셀러 스튜디오 의뢰에 참여하고 수익을 올려보세요."
      />
      <CreatorCampaignsUI
        campaigns={campaigns}
        myParticipations={myParticipations}
        initialComments={initialComments}
        initialDirectMessages={initialDirectMessages}
        participationCounts={participationCounts}
        wishes={(db.campaign_wishes ?? []).filter((w) => w.creator_id === user.id).map((w) => w.campaign_id)}
        initialTab={tab}
        userId={user.id}
        userName={displayName(user)}
        expectedRewards={expectedRewards}
        distributionInfo={distributionInfo}
        myAssignedVideos={myAssignedVideos}
      />
    </div>
  );
}
