import type { CampaignParticipation, ParticipationType } from "./schema";

// 화면과 서버가 함께 쓰는 참여 상태 규칙

/** 선발되거나 반려된 뒤 결과물을 내야 하는 기간 */
export const WORK_DAYS = 7;

export function typeOf(p: CampaignParticipation): ParticipationType {
  return p.participation_type ?? "deploy";
}

/** 결과물을 낸 적이 없는 반려 건은 선발 단계에서 떨어진 것이므로 다시 제출할 수 없다. */
export function canSubmitWork(p: CampaignParticipation): boolean {
  if (p.status === "accepted") return true;
  if (typeOf(p) === "deploy") return p.status === "deploy_rejected" && !!p.deploy_link;
  return p.status === "video_rejected" && !!(p.video_url || p.video_file_data);
}

/** 선발되지 않았거나 그만둔 신청은 참여 인원에 넣지 않는다. */
export function countsAsEntry(p: CampaignParticipation): boolean {
  return p.status !== "cancelled" && (!["deploy_rejected", "video_rejected"].includes(p.status) || canSubmitWork(p));
}

/** 아직 결과물을 내지 않았으면 크리에이터가 스스로 그만둘 수 있다. */
export function canCancel(p: CampaignParticipation): boolean {
  return p.status === "applied" || canSubmitWork(p);
}
