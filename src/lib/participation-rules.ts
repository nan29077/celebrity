import type { CampaignParticipation, ParticipationType } from "./schema";

// 화면과 서버가 함께 쓰는 참여 상태 규칙

export function typeOf(p: CampaignParticipation): ParticipationType {
  return p.participation_type ?? "deploy";
}

/** 결과물을 낸 적이 없는 반려 건은 선발 단계에서 떨어진 것이므로 다시 제출할 수 없다. */
export function canSubmitWork(p: CampaignParticipation): boolean {
  if (p.status === "accepted") return true;
  if (typeOf(p) === "deploy") return p.status === "deploy_rejected" && !!p.deploy_link;
  return p.status === "video_rejected" && !!(p.video_url || p.video_file_data);
}
