import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { canCancel } from "@/lib/participation-rules";
import { formatStamp } from "@/lib/date";
import { notFound } from "next/navigation";
import { Card, PageHeader, StatusBadge, Badge, EmptyState } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { PLATFORM_LABELS } from "@/lib/schema";
import { CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import { formatKRW } from "@/lib/money";
import { nameOf } from "@/lib/queries";
import { cancelParticipationAction, reviewParticipationAction } from "@/lib/actions/campaign-actions";
import {
  IconSearch,
  IconMegaphone,
  IconUsers,
  IconClipboard,
  IconCheckCircle,
} from "@/components/icons";

export const dynamic = "force-dynamic";

function IcPenLine() {
  return <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>;
}
function IcFilm() {
  return <svg viewBox="0 0 24 24" width={18} height={18} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><rect x="2" y="2" width="20" height="20" rx="2.18" ry="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></svg>;
}
function IcXCircle() {
  return <svg viewBox="0 0 24 24" width={16} height={16} fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>;
}

type CampaignStatusStep = { status: string; label: string; description: string; icon: string; };

function StatusIcon({ icon }: { icon: string }) {
  switch (icon) {
    case "draft": return <IcPenLine />;
    case "admin_review": return <IconSearch size={18} strokeWidth={1.75} />;
    case "published": return <IconMegaphone size={18} strokeWidth={1.75} />;
    case "recruiting": return <IconUsers size={18} strokeWidth={1.75} />;
    case "in_progress": return <IcFilm />;
    case "submitted": return <IconClipboard size={18} strokeWidth={1.75} />;
    case "completed": return <IconCheckCircle size={18} strokeWidth={1.75} />;
    default: return null;
  }
}

const STATUS_TIMELINE: CampaignStatusStep[] = [
  { status: "draft", label: "초안", description: "캠페인 작성 중", icon: "draft" },
  { status: "admin_review", label: "검토 중", description: "관리자 검토 대기", icon: "admin_review" },
  { status: "published", label: "공개됨", description: "크리에이터에게 노출 중", icon: "published" },
  { status: "recruiting", label: "모집 중", description: "크리에이터 참여 신청 접수", icon: "recruiting" },
  { status: "in_progress", label: "진행 중", description: "크리에이터 콘텐츠 제작 중", icon: "in_progress" },
  { status: "submitted", label: "납품 검수", description: "크리에이터 납품물 검수 중", icon: "submitted" },
  { status: "completed", label: "완료", description: "캠페인 완료", icon: "completed" },
];

const REJECTED_STATUSES = ["rejected", "cancelled", "refunded"];
function getStatusIndex(status: string): number {
  return STATUS_TIMELINE.findIndex((s) => s.status === status);
}

export default async function ManagedCampaignDetailPage(props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  await requireAdmin();
  const db = getDb();
  const campaign = db.ad_campaigns.find((c) => c.id === params.id);
  if (!campaign) notFound();

  const allPts = (db.campaign_participations ?? []).filter((x) => x.campaign_id === campaign.id);
  const deployPts = allPts.filter((x) => x.participation_type === "deploy" || x.participation_type == null);
  const videoPts = allPts.filter((x) => x.participation_type === "video_production");

  // 요약 지표 — campaign_participations 단일 모델 기준
  const REJECTED_PT = ["video_rejected", "deploy_rejected", "cancelled"];
  const acceptedPtsCount = allPts.filter(
    (p) => p.status !== "applied" && !REJECTED_PT.includes(p.status)
  ).length;
  const submittedPtsCount = allPts.filter((p) =>
    ["video_submitted", "deploy_submitted", "video_approved", "completed"].includes(p.status)
  ).length;

  const currentStatusIndex = getStatusIndex(campaign.status);
  const isRejected = REJECTED_STATUSES.includes(campaign.status);

  let kpiGoals: string[] = [];
  try { if (campaign.kpi_goals) kpiGoals = JSON.parse(campaign.kpi_goals); } catch { /* ignore */ }

  const followerLabels: Record<string, string> = {
    none: "상관없음", "10k": "1만+", "50k": "5만+", "100k": "10만+", "500k": "50만+", "1m": "100만+",
  };
  const genderLabels: Record<string, string> = { all: "전체", female: "여성", male: "남성" };
  const ageLabels: Record<string, string> = { all: "전체", teens: "10대", "20s": "20대", "30s": "30대", "40plus": "40대+" };

  return (
    <div className="space-y-4">
      <PageHeader
        title={campaign.title}
        description={`${campaign.brand_name ? campaign.brand_name + " · " : ""}${CAMPAIGN_TYPE_LABELS[campaign.campaign_type]}`}
      />

      <Card>
        <div className="font-semibold text-gray-800 mb-4">캠페인 진행 현황</div>
        {isRejected ? (
          <div className="flex items-center gap-3 rounded-xl bg-red-50 p-3">
            <IcXCircle />
            <div>
              <div className="font-semibold text-red-700">
                {campaign.status === "rejected" ? "반려됨" : campaign.status === "cancelled" ? "취소됨" : "환불됨"}
              </div>
              {campaign.admin_memo && <p className="text-sm text-red-600 mt-0.5">사유: {campaign.admin_memo}</p>}
            </div>
          </div>
        ) : (
          <ol className="grid gap-2 md:grid-cols-7 md:gap-0">
            {STATUS_TIMELINE.map((step, i) => {
              const isDone = currentStatusIndex > i;
              const isActive = currentStatusIndex === i;
              return (
                <li
                  key={step.status}
                  aria-current={isActive ? "step" : undefined}
                  className="relative flex items-center gap-3 md:flex-col md:gap-2 md:text-center"
                >
                  {i > 0 && (
                    <span aria-hidden className={`absolute -top-2 left-[15px] h-2 w-0.5 md:-left-1/2 md:top-5 md:h-0.5 md:w-full ${isDone || isActive ? "bg-accent-300" : "bg-gray-200"}`} />
                  )}
                  <div className={`relative z-10 grid h-8 w-8 shrink-0 place-items-center rounded-full md:h-10 md:w-10 ${isActive ? "brand-primary ring-4 ring-accent-100" : isDone ? "bg-accent-100 text-accent-700" : "bg-gray-100 text-gray-500"}`}>
                    <StatusIcon icon={step.icon} />
                  </div>
                  <div className="grid flex-1 grid-cols-[3.5rem_auto] items-center gap-1 md:flex md:flex-col">
                    <div className={`text-[13px] font-semibold ${isActive ? "text-accent-700" : isDone ? "text-accent-600" : "text-gray-600"}`}>{step.label}</div>
                    <div className="break-keep text-xs text-gray-500 md:px-1">{step.description}</div>
                  </div>
                </li>
              );
            })}
          </ol>
        )}
        {campaign.admin_memo && !isRejected && (
          <div className="mt-3 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-700">관리자 메모: {campaign.admin_memo}</div>
        )}
        <div className="mt-5 grid grid-cols-3 gap-1 border-t border-gray-100 pt-4 text-sm">
          <div className="text-center">
            <div className="text-2xl font-bold text-accent-600">{allPts.length}</div>
            <div className="text-xs text-gray-500">신청자</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-green-600">{acceptedPtsCount}</div>
            <div className="text-xs text-gray-500">승인 인원</div>
          </div>
          <div className="text-center">
            <div className="text-2xl font-bold text-blue-600">{submittedPtsCount}</div>
            <div className="text-xs text-gray-500">납품 콘텐츠</div>
          </div>
        </div>
      </Card>

      <Card>
        <div className="font-semibold text-gray-800 mb-3">캠페인 정보</div>
        <div className="grid gap-3 sm:grid-cols-2 text-sm">
          {campaign.brand_name && <div><span className="text-gray-500">브랜드명</span><div className="font-medium">{campaign.brand_name}</div></div>}
          {campaign.industry && <div><span className="text-gray-500">업종</span><div className="font-medium">{campaign.industry}</div></div>}
          <div><span className="text-gray-500">캠페인 유형</span><div className="font-medium">{CAMPAIGN_TYPE_LABELS[campaign.campaign_type]}</div></div>
          <div><span className="text-gray-500">플랫폼</span><div className="font-medium">{campaign.platforms.map((pl) => PLATFORM_LABELS[pl]).join(", ")}</div></div>
          <div><span className="text-gray-500">배포 건수</span><div className="font-medium">{campaign.distribution_count}건</div></div>
          <div><span className="text-gray-500">집행 금액</span><div className="font-bold text-accent-600">{formatKRW(campaign.total_cost)}</div></div>
          {campaign.start_date && <div><span className="text-gray-500">시작 희망일</span><div className="font-medium">{campaign.start_date.slice(0, 10)}</div></div>}
          {campaign.end_date && <div><span className="text-gray-500">종료 희망일</span><div className="font-medium">{campaign.end_date.slice(0, 10)}</div></div>}
        </div>
        {campaign.description && (
          <div className="mt-3 text-sm"><span className="text-gray-500">설명</span><p className="mt-1 text-gray-700">{campaign.description}</p></div>
        )}
      </Card>

      {(campaign.creator_min_followers || campaign.creator_gender || campaign.creator_age_group) && (
        <Card>
          <div className="font-semibold text-gray-800 mb-3">크리에이터 자격 요건</div>
          <div className="grid gap-3 sm:grid-cols-3 text-sm">
            {campaign.creator_min_followers && <div><span className="text-gray-500">최소 팔로워</span><div className="font-medium">{followerLabels[campaign.creator_min_followers] ?? campaign.creator_min_followers}</div></div>}
            {campaign.creator_gender && <div><span className="text-gray-500">선호 성별</span><div className="font-medium">{genderLabels[campaign.creator_gender] ?? campaign.creator_gender}</div></div>}
            {campaign.creator_age_group && <div><span className="text-gray-500">선호 연령대</span><div className="font-medium">{ageLabels[campaign.creator_age_group] ?? campaign.creator_age_group}</div></div>}
          </div>
          {campaign.creator_requirements && (
            <div className="mt-2 text-sm"><span className="text-gray-500">추가 요구사항</span><p className="mt-1 text-gray-700">{campaign.creator_requirements}</p></div>
          )}
        </Card>
      )}

      {(campaign.utm_link || campaign.promo_code || kpiGoals.length > 0) && (
        <Card>
          <div className="font-semibold text-gray-800 mb-3">성과 추적</div>
          <div className="space-y-2 text-sm">
            {campaign.utm_link && <div><span className="text-gray-500">UTM 링크</span><div className="font-medium break-all text-accent-600">{campaign.utm_link}</div></div>}
            {campaign.promo_code && <div><span className="text-gray-500">할인코드</span><div className="font-mono font-bold text-lg text-accent-600">{campaign.promo_code}</div></div>}
            {kpiGoals.length > 0 && (
              <div><span className="text-gray-500">목표 KPI</span><div className="mt-1 flex flex-wrap gap-1">{kpiGoals.map((k) => <Badge key={k} tone="purple">{k}</Badge>)}</div></div>
            )}
          </div>
        </Card>
      )}

      {deployPts.length > 0 && (
        <Card>
          <div className="font-semibold text-gray-800 mb-3">배포 참여자 ({deployPts.length}명)</div>
          <div className="space-y-2">
            {deployPts.map((pt) => (
              <div key={pt.id} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{nameOf(db, pt.creator_id)}</span>
                    <StatusBadge status={pt.status} />
                  </div>
                  {pt.status === "applied" && (
                    <div className="flex flex-wrap gap-1">
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="approve" />
                        <SubmitButton size="sm">선발 승인</SubmitButton>
                      </form>
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="reject" />
                        <SubmitButton size="sm" variant="outline">반려</SubmitButton>
                      </form>
                    </div>
                  )}
                  {canCancel(pt) && pt.status !== "applied" && (
                    <form action={cancelParticipationAction} className="flex flex-wrap items-center justify-end gap-2">
                      <input type="hidden" name="participation_id" value={pt.id} />
                      <span className="text-xs text-gray-500">{pt.due_at ? `제출 기한 ${formatStamp(pt.due_at)}` : "제출 대기 중"}</span>
                      <SubmitButton size="sm" variant="outline">참여 취소</SubmitButton>
                    </form>
                  )}
                </div>
                {pt.status === "deploy_submitted" && (
                  <div className="mt-2 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-gray-500">배포 링크:</span>
                      {pt.deploy_link
                        ? <a href={pt.deploy_link} target="_blank" rel="noreferrer" className="text-accent-600 underline font-medium break-all">게시물 확인하기</a>
                        : <span className="text-gray-500">링크 없음</span>
                      }
                    </div>
                    {pt.deploy_note && <p className="text-xs text-gray-500">{pt.deploy_note}</p>}
                    <div className="flex flex-wrap gap-1">
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="approve" />
                        <SubmitButton size="sm">배포 승인</SubmitButton>
                      </form>
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="reject" />
                        <SubmitButton size="sm" variant="outline">반려</SubmitButton>
                      </form>
                    </div>
                  </div>
                )}
                {pt.status === "cancelled" && <p className="mt-1 text-xs text-gray-500">{pt.rejection_reason}</p>}
                {pt.status === "deploy_rejected" && pt.rejection_reason && (
                  <p className="mt-1 text-xs text-red-600">반려 사유: {pt.rejection_reason}</p>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {videoPts.length > 0 && (
        <Card>
          <div className="font-semibold text-gray-800 mb-3">영상제작 참여자 ({videoPts.length}명)</div>
          <div className="space-y-2">
            {videoPts.map((pt) => (
              <div key={pt.id} className="rounded-xl border border-gray-100 bg-gray-50 px-3 py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2 text-sm">
                    <span className="font-medium">{nameOf(db, pt.creator_id)}</span>
                    <StatusBadge status={pt.status} />
                  </div>
                  {pt.status === "applied" && (
                    <div className="flex flex-wrap gap-1">
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="approve" />
                        <SubmitButton size="sm">선발 승인</SubmitButton>
                      </form>
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="reject" />
                        <SubmitButton size="sm" variant="outline">반려</SubmitButton>
                      </form>
                    </div>
                  )}
                  {canCancel(pt) && pt.status !== "applied" && (
                    <form action={cancelParticipationAction} className="flex flex-wrap items-center justify-end gap-2">
                      <input type="hidden" name="participation_id" value={pt.id} />
                      <span className="text-xs text-gray-500">{pt.due_at ? `제출 기한 ${formatStamp(pt.due_at)}` : "제출 대기 중"}</span>
                      <SubmitButton size="sm" variant="outline">참여 취소</SubmitButton>
                    </form>
                  )}
                </div>
                {pt.status === "video_submitted" && (
                  <div className="mt-2 space-y-2">
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="text-gray-500">제출 영상:</span>
                      {pt.video_url
                        ? <a href={pt.video_url} target="_blank" rel="noreferrer" className="text-accent-600 underline font-medium break-all">영상 확인하기</a>
                        : <span className="text-gray-500">URL 없음</span>
                      }
                    </div>
                    {pt.video_note && <p className="text-xs text-gray-500">{pt.video_note}</p>}
                    <div className="flex flex-wrap gap-1">
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="approve" />
                        <SubmitButton size="sm">영상 승인</SubmitButton>
                      </form>
                      <form action={reviewParticipationAction}>
                        <input type="hidden" name="participation_id" value={pt.id} />
                        <input type="hidden" name="expected_status" value={pt.status} />
                        <input type="hidden" name="decision" value="reject" />
                        <SubmitButton size="sm" variant="outline">반려</SubmitButton>
                      </form>
                    </div>
                  </div>
                )}
                {pt.status === "video_approved" && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    <form action={reviewParticipationAction}>
                      <input type="hidden" name="participation_id" value={pt.id} />
                      <input type="hidden" name="expected_status" value={pt.status} />
                      <input type="hidden" name="decision" value="approve" />
                      <SubmitButton size="sm">완료 처리 (수익 지급)</SubmitButton>
                    </form>
                  </div>
                )}
                {pt.status === "cancelled" && <p className="mt-1 text-xs text-gray-500">{pt.rejection_reason}</p>}
                {pt.status === "video_rejected" && pt.rejection_reason && (
                  <p className="mt-1 text-xs text-red-600">반려 사유: {pt.rejection_reason}</p>
                )}
              </div>
            ))}
          </div>
        </Card>
      )}

      {allPts.length === 0 && (
        <EmptyState title="아직 활동이 없습니다" description="캠페인이 승인되면 크리에이터들이 참여 신청을 시작합니다." />
      )}
    </div>
  );
}
