import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import Link from "next/link";
import { Heart } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { Card, PageHeader, StatusBadge, Badge } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { PLATFORM_LABELS } from "@/lib/schema";
import { CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import { formatKRW } from "@/lib/money";
import { canSubmitWork } from "@/lib/participation-rules";
import { isDistributionUnlocked } from "@/lib/distribution";
import { formatStamp } from "@/lib/date";
import { creatorDeployPayout, creatorVideoPayout } from "@/lib/queries";
import {
  toggleCampaignWishAction,
  joinParticipationAction as _joinParticipationAction,
  submitParticipationWorkAction as _submitParticipationWorkAction,
} from "@/lib/actions/campaign-actions";

// ActionState 를 반환하는 액션을 <form action={...}> 에 그대로 넘길 수 없어 void 래퍼를 둔다.
// 래퍼 자체도 서버 액션이어야 하므로 "use server" 를 명시한다(미명시 시 렌더 단계에서
// "Functions cannot be passed directly to Client Components" 오류 발생).
async function joinParticipationAction(fd: FormData): Promise<void> {
  "use server";
  const result = await _joinParticipationAction(fd);
  if (!result.ok) redirect("/creator/campaigns/" + encodeURIComponent(String(fd.get("campaign_id"))) + "?error=" + encodeURIComponent(result.message ?? ""));
}
async function toggleWish(fd: FormData): Promise<void> {
  "use server";
  await toggleCampaignWishAction(String(fd.get("campaign_id") || ""));
}
async function submitParticipationWorkAction(fd: FormData): Promise<void> {
  "use server";
  const result = await _submitParticipationWorkAction(fd);
  if (!result.ok) redirect("/creator/campaigns/" + encodeURIComponent(String(fd.get("campaign_id"))) + "?error=" + encodeURIComponent(result.message ?? ""));
}

export const dynamic = "force-dynamic";

// campaign_participations 상태별 안내 문구
const PARTICIPATION_STATUS_MESSAGES: Record<string, string> = {
  applied: "신청이 접수되었습니다. 선발을 기다려 주세요.",
  accepted: "선발되었습니다! 작업을 진행해 주세요.",
  video_submitted: "제출한 영상이 검토 중입니다.",
  video_approved: "영상이 승인되었습니다.",
  video_rejected: "영상이 반려되었습니다.",
  deploy_submitted: "배포 인증이 검토 중입니다.",
  deploy_rejected: "배포가 반려되었습니다.",
  completed: "완료되었습니다. 수익이 정산되었습니다.",
  cancelled: "참여가 취소되었습니다.",
};

export default async function CreatorCampaignDetailPage(props: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const params = await props.params;
  const { error } = await props.searchParams;
  const user = await requirePartner();
  const db = getDb();

  const campaign = db.ad_campaigns.find((c) => c.id === params.id);
  if (!campaign) notFound();

  const allMyPts = (db.campaign_participations ?? []).filter(
    (x) => x.campaign_id === campaign.id && x.creator_id === user.id
  );
  // 공개 전이거나 반려된 캠페인은 참여자에게만 보인다.
  if (!allMyPts.length && !["recruiting", "published", "in_progress", "submitted", "completed"].includes(campaign.status)) notFound();
  const activePts = allMyPts.filter((x) => x.status !== "cancelled");
  const myDeployPt = activePts.find((x) => x.participation_type === "deploy" || x.participation_type == null);
  const deployOpen = isDistributionUnlocked(db, campaign);
  const myVideoPt = activePts.find((x) => x.participation_type === "video_production");

  const followerLabels: Record<string, string> = {
    none: "상관없음", "10k": "1만+", "50k": "5만+", "100k": "10만+", "500k": "50만+", "1m": "100만+",
  };
  const genderLabels: Record<string, string> = { all: "전체", female: "여성", male: "남성" };
  const ageLabels: Record<string, string> = { all: "전체", teens: "10대", "20s": "20대", "30s": "30대", "40plus": "40대+" };

  const wished = (db.campaign_wishes ?? []).some((w) => w.creator_id === user.id && w.campaign_id === campaign.id);
  const recruiting = ["recruiting", "published", "in_progress"].includes(campaign.status);

  let kpiGoals: string[] = [];
  try { if (campaign.kpi_goals) kpiGoals = JSON.parse(campaign.kpi_goals); } catch { /* ignore */ }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error.slice(0, 100)}</p>}
      <PageHeader
        title={campaign.title}
        description={`${CAMPAIGN_TYPE_LABELS[campaign.campaign_type]} · ${campaign.platforms.map((pl) => PLATFORM_LABELS[pl]).join(", ")}`}
        action={(wished || recruiting) && (
          <form action={toggleWish}>
            <input type="hidden" name="campaign_id" value={campaign.id} />
            <button aria-pressed={wished} className="flex min-h-11 items-center gap-2 rounded-full border border-accent-200 bg-white px-4 text-sm font-semibold text-accent-700">
              <Heart size={16} fill={wished ? "currentColor" : "none"} />{wished ? "찜 해제" : "찜하기"}
            </button>
          </form>
        )}
      />

      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <StatusBadge status={campaign.status} />
              {campaign.brand_name && <Badge tone="blue">{campaign.brand_name}</Badge>}
              {campaign.industry && <Badge tone="gray">{campaign.industry}</Badge>}
            </div>
            {campaign.description && <p className="text-sm text-gray-600 mt-2">{campaign.description}</p>}
          </div>
          <div className="text-right">
            <div className="text-xs text-gray-500">예상 보상</div>
            {(campaign.video_production_count ?? 0) > 0 && (
              <div className="text-sm text-gray-600">영상제작 <span className="text-lg font-bold text-accent-600">{formatKRW(creatorVideoPayout(db, campaign.video_duration_tier))}</span></div>
            )}
            {campaign.distribution_count > 0 && (
              <div className="text-sm text-gray-600">배포 <span className="text-lg font-bold text-accent-600">{formatKRW(creatorDeployPayout(db, campaign.platforms))}</span></div>
            )}
            <div className="text-xs text-gray-500">/ 건</div>
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 text-sm">
          <div><span className="text-gray-500">캠페인 유형</span><div className="font-medium">{CAMPAIGN_TYPE_LABELS[campaign.campaign_type]}</div></div>
          <div><span className="text-gray-500">플랫폼</span><div className="font-medium">{campaign.platforms.map((pl) => PLATFORM_LABELS[pl]).join(", ")}</div></div>
          <div><span className="text-gray-500">배포 건수</span><div className="font-medium">{campaign.distribution_count}건</div></div>
          {campaign.start_date && <div><span className="text-gray-500">시작 희망일</span><div className="font-medium">{campaign.start_date.slice(0, 10)}</div></div>}
          {campaign.end_date && <div><span className="text-gray-500">종료 희망일</span><div className="font-medium">{campaign.end_date.slice(0, 10)}</div></div>}
          {campaign.target_keywords && <div><span className="text-gray-500">타겟 키워드</span><div className="font-medium">{campaign.target_keywords}</div></div>}
        </div>
      </Card>

      {(campaign.creator_min_followers || campaign.creator_gender || campaign.creator_age_group || campaign.creator_requirements) && (
        <Card>
          <div className="font-semibold text-gray-900 mb-3">크리에이터 자격 요건</div>
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            {campaign.creator_min_followers && <div><span className="text-gray-500">최소 팔로워</span><div className="font-medium">{followerLabels[campaign.creator_min_followers] ?? campaign.creator_min_followers}</div></div>}
            {campaign.creator_gender && <div><span className="text-gray-500">선호 성별</span><div className="font-medium">{genderLabels[campaign.creator_gender] ?? campaign.creator_gender}</div></div>}
            {campaign.creator_age_group && <div><span className="text-gray-500">선호 연령대</span><div className="font-medium">{ageLabels[campaign.creator_age_group] ?? campaign.creator_age_group}</div></div>}
          </div>
          {campaign.creator_requirements && (
            <div className="mt-3 text-sm"><span className="text-gray-500">추가 요구사항</span><p className="mt-1 text-gray-800">{campaign.creator_requirements}</p></div>
          )}
        </Card>
      )}

      {(campaign.brief_product_name || campaign.brief_product_detail || campaign.brief_tone) && (
        <Card>
          <div className="font-semibold text-gray-900 mb-3">영상 제작 브리프</div>
          <div className="space-y-3 text-sm">
            {campaign.brief_product_name && <div><span className="text-gray-500">제품/서비스명</span><div className="font-medium">{campaign.brief_product_name}</div></div>}
            {campaign.brief_product_detail && <div><span className="text-gray-500">상세 설명</span><p className="mt-1 text-gray-800 whitespace-pre-wrap">{campaign.brief_product_detail}</p></div>}
            <div className="grid gap-3 sm:grid-cols-2">
              {campaign.brief_tone && <div><span className="text-gray-500">톤앤매너</span><div className="font-medium">{campaign.brief_tone}</div></div>}
              {campaign.brief_style && <div><span className="text-gray-500">영상 스타일</span><div className="font-medium">{campaign.brief_style}</div></div>}
              {campaign.brief_target_audience && <div><span className="text-gray-500">타겟 소비자층</span><div className="font-medium">{campaign.brief_target_audience}</div></div>}
            </div>
            {campaign.brief_key_messages && <div><span className="text-gray-500">핵심 메시지</span><p className="mt-1 text-gray-800 whitespace-pre-wrap">{campaign.brief_key_messages}</p></div>}
            {campaign.brief_avoid && <div><span className="text-gray-500">금지 사항</span><p className="mt-1 text-red-700 whitespace-pre-wrap">{campaign.brief_avoid}</p></div>}
            {campaign.brief_hashtags && <div><span className="text-gray-500">해시태그</span><div className="font-medium">{campaign.brief_hashtags}</div></div>}
          </div>
        </Card>
      )}

      {(campaign.utm_link || campaign.promo_code || kpiGoals.length > 0) && (
        <Card>
          <div className="font-semibold text-gray-800 mb-3">성과 추적 요청</div>
          <div className="space-y-2 text-sm">
            {campaign.utm_link && <div><span className="text-gray-500">UTM 링크</span><div className="font-medium break-all text-accent-600">{campaign.utm_link}</div></div>}
            {campaign.promo_code && <div><span className="text-gray-500">할인코드</span><div className="font-mono font-bold text-lg text-accent-600">{campaign.promo_code}</div></div>}
            {kpiGoals.length > 0 && (
              <div><span className="text-gray-500">목표 KPI</span><div className="mt-1 flex flex-wrap gap-1">{kpiGoals.map((k) => <Badge key={k} tone="purple">{k}</Badge>)}</div></div>
            )}
          </div>
        </Card>
      )}

      {allMyPts.length > 0 && (
        <Card>
          <div className="font-semibold text-gray-800 mb-2">내 참여 상태</div>
          <div className="space-y-2">
            {allMyPts.map((pt) => (
              <div key={pt.id} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone={pt.participation_type === "video_production" ? "purple" : "blue"}>
                    {pt.participation_type === "video_production" ? "영상제작" : "배포"}
                  </Badge>
                  <StatusBadge status={pt.status} />
                  <span className="text-sm text-gray-600">
                    {PARTICIPATION_STATUS_MESSAGES[pt.status] ?? ""}
                  </span>
                </div>
                {pt.due_at && canSubmitWork(pt) && (
                  <p className="mt-1 text-xs font-semibold text-gray-700">제출 기한 {formatStamp(pt.due_at)}. 지나면 참여가 자동으로 취소됩니다.</p>
                )}
                {pt.rejection_reason && (
                  <p className="mt-1 text-xs text-red-600">{pt.status === "cancelled" ? "취소 사유" : "반려 사유"}: {pt.rejection_reason}</p>
                )}
                {pt.deploy_link && (
                  <a href={pt.deploy_link} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-accent-600 underline">
                    내 배포 링크 보기
                  </a>
                )}
                {pt.video_url && (
                  <a href={pt.video_url} target="_blank" rel="noreferrer" className="mt-1 block text-xs text-accent-600 underline">
                    내 제출 영상 보기
                  </a>
                )}
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-gray-500">
            결과물 제출과 참여 취소는 <Link href="/creator/campaigns?tab=my" className="font-semibold text-accent-700 underline">캠페인 목록</Link>의 내 참여에서도 할 수 있습니다.
          </p>
        </Card>
      )}

      {["recruiting", "published", "in_progress"].includes(campaign.status) && (campaign.distribution_count > 0 || (campaign.video_production_count ?? 0) > 0) && (
        <Card>
          <div className="font-semibold text-gray-800 mb-3">캠페인 참여</div>
          <div className="space-y-4">

            {campaign.distribution_count > 0 && (
              <div className="rounded-xl border border-blue-100 bg-blue-50 px-4 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-blue-800">배포 참여</div>
                    <div className="text-xs text-blue-600 mt-0.5">배포 건수: {campaign.distribution_count}건</div>
                  </div>
                  {!myDeployPt && !deployOpen && <span className="max-w-48 text-right text-xs text-blue-700">영상 제작과 승인이 모두 끝나면 신청할 수 있습니다.</span>}
                  {!myDeployPt && deployOpen && (
                    <form action={joinParticipationAction}>
                      <input type="hidden" name="campaign_id" value={campaign.id} />
                      <input type="hidden" name="participation_type" value="deploy" />
                      <SubmitButton size="sm">배포 참여 신청</SubmitButton>
                    </form>
                  )}
                  {myDeployPt && <StatusBadge status={myDeployPt.status} />}
                </div>

                {myDeployPt && (
                  <div className="mt-2 text-xs text-blue-700">
                    {myDeployPt.status === "applied" && "참여 신청 완료. 운영팀의 선발 승인을 기다리세요."}
                    {myDeployPt.status === "deploy_submitted" && "제출 완료. 운영팀 검토 중입니다."}
                    {myDeployPt.status === "deploy_approved" && "승인 완료!"}
                    {myDeployPt.status === "completed" && "완료! 수익이 지급되었습니다."}
                  </div>
                )}

                {myDeployPt && myDeployPt.status === "deploy_submitted" && myDeployPt.deploy_link && (
                  <div className="mt-2 text-xs text-gray-600">
                    제출 링크:{" "}
                    <a href={myDeployPt.deploy_link} target="_blank" rel="noreferrer" className="text-accent-600 underline break-all">{myDeployPt.deploy_link}</a>
                  </div>
                )}

                {myDeployPt && myDeployPt.status === "deploy_rejected" && (
                  <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    반려됨: {myDeployPt.rejection_reason ?? "사유 없음"}
                  </div>
                )}

                {myDeployPt && canSubmitWork(myDeployPt) && (
                  <form action={submitParticipationWorkAction} className="mt-3 space-y-3 border-t border-blue-100 pt-3">
                    <input type="hidden" name="campaign_id" value={campaign.id} />
                    <input type="hidden" name="participation_id" value={myDeployPt.id} />
                    <div>
                      <label className="text-xs font-medium text-blue-700 block mb-1">배포 링크 (SNS 게시물 URL)</label>
                      <input name="deploy_link" type="url" placeholder="https://www.instagram.com/p/..." required
                        className="w-full rounded-xl border border-blue-200 px-3 py-2 text-sm focus:border-accent-600 focus:outline-none" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-blue-700 block mb-1">메모 (선택)</label>
                      <textarea name="note" rows={2} placeholder="배포 관련 특이사항이 있으면 입력해주세요."
                        className="w-full rounded-xl border border-blue-200 px-3 py-2 text-sm focus:border-accent-600 focus:outline-none" />
                    </div>
                    <SubmitButton size="sm">배포 링크 제출</SubmitButton>
                  </form>
                )}
              </div>
            )}

            {(campaign.video_production_count ?? 0) > 0 && (
              <div className="rounded-xl border border-purple-100 bg-purple-50 px-4 py-3">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-sm font-semibold text-purple-800">영상제작 참여</div>
                    <div className="text-xs text-purple-600 mt-0.5">영상제작 건수: {campaign.video_production_count}건</div>
                  </div>
                  {!myVideoPt && (
                    <form action={joinParticipationAction}>
                      <input type="hidden" name="campaign_id" value={campaign.id} />
                      <input type="hidden" name="participation_type" value="video_production" />
                      <SubmitButton size="sm">영상제작 참여 신청</SubmitButton>
                    </form>
                  )}
                  {myVideoPt && <StatusBadge status={myVideoPt.status} />}
                </div>

                {myVideoPt && (
                  <div className="mt-2 text-xs text-purple-700">
                    {myVideoPt.status === "applied" && "참여 신청 완료. 운영팀의 선발 승인을 기다리세요."}
                    {myVideoPt.status === "video_submitted" && "제출 완료. 운영팀 검토 중입니다."}
                    {myVideoPt.status === "video_approved" && "영상 승인 완료! 제작비 정산을 기다려 주세요."}
                    {myVideoPt.status === "completed" && "완료! 수익이 지급되었습니다."}
                  </div>
                )}

                {myVideoPt && myVideoPt.status === "video_submitted" && myVideoPt.video_url && (
                  <div className="mt-2 text-xs text-gray-600">
                    제출 영상:{" "}
                    <a href={myVideoPt.video_url} target="_blank" rel="noreferrer" className="text-accent-600 underline break-all">{myVideoPt.video_url}</a>
                  </div>
                )}

                {myVideoPt && myVideoPt.status === "video_rejected" && (
                  <div className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                    반려됨: {myVideoPt.rejection_reason ?? "사유 없음"}
                  </div>
                )}

                {myVideoPt && canSubmitWork(myVideoPt) && (
                  <form action={submitParticipationWorkAction} className="mt-3 space-y-3 border-t border-purple-100 pt-3">
                    <input type="hidden" name="campaign_id" value={campaign.id} />
                    <input type="hidden" name="participation_id" value={myVideoPt.id} />
                    <div>
                      <label className="text-xs font-medium text-purple-700 block mb-1">영상 URL (Google Drive, Dropbox, YouTube 비공개 링크 등)</label>
                      <input name="video_url" type="url" placeholder="https://drive.google.com/..." required
                        className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm focus:border-accent-600 focus:outline-none" />
                    </div>
                    <div>
                      <label className="text-xs font-medium text-purple-700 block mb-1">제작 메모 (선택)</label>
                      <textarea name="note" rows={2} placeholder="영상 제작 관련 특이사항이 있으면 입력해주세요."
                        className="w-full rounded-xl border border-purple-200 px-3 py-2 text-sm focus:border-accent-600 focus:outline-none" />
                    </div>
                    <SubmitButton size="sm">영상 제출</SubmitButton>
                  </form>
                )}
              </div>
            )}

          </div>
        </Card>
      )}
    </div>
  );
}
