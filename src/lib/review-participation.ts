import { tx } from "./db";
import type { Profile } from "./schema";
import { addWalletTx, audit, notify } from "./services";
import { creatorDeployPayout, creatorVideoPayout } from "./queries";
import { markVideoDistributed, syncCampaignVideos } from "./distribution";
import { isSlotFull, workDue } from "./participation";

// 화면에 표시한 단계와 현재 상태가 일치할 때에만 한 단계 진행한다.
// 검수와 정산을 한 트랜잭션에서 처리해 여러 화면의 중복 요청을 방지한다.
export function reviewParticipation(
  admin: Profile,
  participationId: string,
  expectedStatus: string,
  decision: string,
  reason: string
) {
  const stale = { ok: false as const, message: "처리 상태가 바뀌었습니다. 새로고침 후 다시 확인해 주세요." };
  if (admin.role !== "admin" || admin.status !== "active") return stale;
  if (decision !== "approve" && decision !== "reject") return stale;
  return tx(db => {
    const p = (db.campaign_participations ?? []).find((x) => x.id === participationId);
    if (!p || p.status !== expectedStatus) return stale;
    if (!["applied", "video_submitted", "deploy_submitted", "video_approved"].includes(p.status)) return stale;
    if (p.status === "video_approved" && decision !== "approve") return stale;
    const campaign = db.ad_campaigns.find((c) => c.id === p.campaign_id);
    if (!campaign) return stale;

    const ptype = p.participation_type ?? "deploy";
    let note = "";

    if (p.status === "applied") {
      // 단계 1: 크리에이터 선발 승인/반려
      if (decision === "approve") {
        // 비용을 받은 건수보다 많이 선발하면 예산을 넘겨 지급하게 된다.
        if (isSlotFull(db, campaign, ptype)) return { ok: false as const, message: "모집 건수를 모두 선발했습니다. 추가로 선발할 수 없습니다." };
        p.status = "accepted";
        p.due_at = workDue();
        note = "참여자로 선발되었습니다. 제출 기한 안에 결과물을 내 주세요";
      } else if (decision === "reject") {
        note = "이번에는 선발되지 않았습니다";
        p.status = ptype === "video_production" ? "video_rejected" : "deploy_rejected";
        p.rejection_reason = reason || "선발되지 않았습니다.";
      }
    } else if (p.status === "video_submitted") {
      // 단계 3 (영상제작): 제출된 영상 승인/반려
      if (decision === "approve") {
        p.status = "video_approved";
        // 제작·승인된 영상을 배포 풀(campaign_videos)에 추가
        syncCampaignVideos(db, campaign);
        note = "제출한 영상이 승인되었습니다";
      }
      else if (decision === "reject") { note = "제출한 영상이 반려되었습니다. 사유를 확인하고 다시 제출해 주세요"; p.status = "video_rejected"; p.rejection_reason = reason || "반려 처리되었습니다."; p.due_at = workDue(); }
    } else if (p.status === "deploy_submitted") {
      if (decision === "approve") {
        // 정책설정의 플랫폼별 크리에이터 배포 지급액(평균) 적립
        const reward = creatorDeployPayout(db, campaign.platforms);
        addWalletTx(db, { userId: p.creator_id, type: "campaign_reward", amount: reward, status: "available", relatedTable: "campaign_participations", relatedId: p.id, memo: `배포 완료 수익: ${campaign.title}` });
        // 분배받은 영상을 배포완료 처리
        markVideoDistributed(db, p.id);
        note = `배포가 승인되어 수익 ${reward.toLocaleString("ko-KR")}원이 적립되었습니다`;
        p.status = "completed";
      } else if (decision === "reject") { note = "배포가 반려되었습니다. 사유를 확인하고 다시 제출해 주세요"; p.status = "deploy_rejected"; p.rejection_reason = reason || "배포가 반려되었습니다."; p.due_at = workDue(); }
    } else if (p.status === "video_approved") {
      if (decision === "approve") {
        // 정책설정의 영상 길이 구간별 크리에이터 제작 단가 적립
        const reward = creatorVideoPayout(db, campaign.video_duration_tier);
        addWalletTx(db, { userId: p.creator_id, type: "campaign_reward", amount: reward, status: "available", relatedTable: "campaign_participations", relatedId: p.id, memo: `영상제작 완료 수익: ${campaign.title}` });
        note = `제작비 ${reward.toLocaleString("ko-KR")}원이 적립되었습니다`;
        p.status = "completed";
      }
    }
    p.updated_at = new Date().toISOString();
    if (note) notify(db, p.creator_id, `[${campaign.title}] ${note}.`, "/creator/campaigns?tab=my");
    audit(db, { actorId: admin.id, action: `participation_${decision}_${p.status}`, targetTable: "campaign_participations", targetId: participationId });
    return { ok: true as const, participation: p };
  });
}
