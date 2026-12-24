import Link from "next/link";
import { AdminFilters } from "../filters";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { Card, LinkButton, PageHeader, StatusBadge, EmptyState, Badge, Input } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatKRW } from "@/lib/money";
import { nameOf } from "@/lib/queries";
import { PLATFORM_LABELS } from "@/lib/schema";
import { CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import {
  reviewCampaignAction,
  completeCampaignAction,
  reviewParticipationAction,
} from "@/lib/actions/campaign-actions";
import { unspentBudget } from "@/lib/participation";
import { CampaignComments } from "@/components/campaigns/campaign-comments";
import { ReasonDialog } from "@/components/reason-dialog";

export const dynamic = "force-dynamic";

export default async function AdminCampaignsPage(props: { searchParams: Promise<{ status?: string; error?: string }> }) {
  const searchParams = await props.searchParams;
  await requireRole("admin");
  const db = getDb();
  const all = db.ad_campaigns;
  const tabs = [
    { key: "all", label: "전체", rows: all },
    { key: "review", label: "검수 대기", rows: all.filter(c => c.status === "admin_review") },
    { key: "active", label: "진행 중", rows: all.filter(c => ["recruiting", "published", "in_progress", "submitted"].includes(c.status)) },
    { key: "closed", label: "종료", rows: all.filter(c => ["completed", "rejected", "cancelled", "refunded"].includes(c.status)) },
  ];
  const selected = tabs.find(t => t.key === searchParams.status) ?? tabs[0];
  const campaigns = [...selected.rows].sort((a,b) =>
    Number(b.status === "admin_review") - Number(a.status === "admin_review") || b.created_at.localeCompare(a.created_at)
  );

  const wishes = (id: string) => (db.campaign_wishes ?? []).filter((w) => w.campaign_id === id).length;
  const commentsBycampaign: Record<string, import("@/lib/schema").CampaignComment[]> = {};
  for (const c of campaigns) {
    commentsBycampaign[c.id] = (db.campaign_comments ?? []).filter((cm) => cm.campaign_id === c.id);
  }

  return (
    <div className="space-y-4">
      <PageHeader title="광고 검수·게시" description="캠페인을 검토해 공개하고 참여자의 작업과 집행을 마무리하세요."
        action={<div className="grid gap-2 min-[380px]:flex min-[380px]:flex-wrap">
          <LinkButton href="/admin/campaigns/manage" variant="outline">참여자·결과물 검수</LinkButton>
          <LinkButton href="/admin/campaigns/new">광고 등록</LinkButton>
        </div>} />
      {searchParams.error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{searchParams.error.slice(0, 100)}</p>}
      <AdminFilters label="광고 상태" options={tabs.map(tab => ({
        label: tab.label, count: tab.rows.length, active: tab === selected, href: "/admin/campaigns?status=" + tab.key,
      }))} />
      {campaigns.length === 0 ? (
        <EmptyState title="캠페인이 없습니다" />
      ) : (
        campaigns.map((c) => {
          const initialComments = commentsBycampaign[c.id] ?? [];
          const pts = (db.campaign_participations ?? []).filter((x) => x.campaign_id === c.id);
          return (
            <Card key={c.id}>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-bold text-gray-900"><Link className="break-all hover:text-accent-600" href={"/admin/campaigns/" + c.id}>{c.title}</Link></h3>
                    <StatusBadge status={c.status} />
                  </div>
                  <p className="mt-1 text-sm text-gray-500">
                    {c.brand_name || "크레비오"} · {CAMPAIGN_TYPE_LABELS[c.campaign_type]} ·{" "}
                    {[c.platforms.map(pl => PLATFORM_LABELS[pl]).join(", "),
                      c.video_production_count ? "제작 " + c.video_production_count + "건" : "",
                      c.distribution_count ? "배포 " + c.distribution_count + "건" : "",
                      wishes(c.id) ? "찜 " + wishes(c.id) + "명" : ""].filter(Boolean).join(" · ")}
                    {c.distribution_count > 0 && c.platform_distributions && Object.keys(c.platform_distributions).length > 0 && (
                      <span className="ml-1 text-gray-500">
                        ({Object.entries(c.platform_distributions)
                          .filter(([, v]) => v > 0)
                          .map(([pl, v]) => `${PLATFORM_LABELS[pl as keyof typeof PLATFORM_LABELS]} ${v}건`)
                          .join(" / ")})
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex w-full items-center justify-between gap-2 sm:block sm:w-auto sm:text-right">
                  <div className="text-sm text-gray-500">집행 금액</div>
                  <div className="text-lg font-bold text-accent-600">{formatKRW(c.total_cost)}</div>
                </div>
              </div>

              {c.status === "admin_review" && (
                <div className="mt-3 flex flex-wrap items-end gap-2 rounded-xl bg-gray-50 p-3">
                <form action={reviewCampaignAction} className="flex min-w-0 grow items-end gap-2 sm:grow-0">
                  {/* name="id"는 form.id를 가려 React가 누른 버튼의 값을 보내지 못한다. */}
                  <input type="hidden" name="campaign_id" value={c.id} />
                  <Input name="admin_memo" aria-label="관리자 메모" placeholder="관리자 메모 (선택)" className="min-w-0 sm:w-72" />
                  <button name="decision" value="publish" className="brand-primary min-h-11 shrink-0 px-4 py-2 text-sm font-semibold">
                    승인·게시
                  </button>
                </form>
                <ReasonDialog action={reviewCampaignAction} fields={{ campaign_id: c.id, decision: "reject" }} label="반려 (포인트 환불)" title="광고 반려"
                  description={`집행 금액 ${formatKRW(c.point_spent)}을 광고 예산으로 돌려놓습니다. 반려한 광고는 다시 게시할 수 없습니다.`} placeholder="반려 사유를 적어 주세요" />
                </div>
              )}

              {pts.length > 0 && (
                <div className="mt-3 border-t border-gray-100 pt-3">
                  <div className="mb-2 text-xs font-bold text-gray-500">참여자 검토</div>
                  <div className="space-y-2">
                    {pts.map((pt) => (
                      <div key={pt.id} className="rounded-lg bg-gray-50 px-3 py-2 text-sm">
                        <div className="flex items-center justify-between flex-wrap gap-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{nameOf(db, pt.creator_id)}</span>
                            <Badge tone={pt.participation_type === "deploy" ? "blue" : "purple"}>
                              {pt.participation_type === "deploy" ? "배포" : "영상제작"}
                            </Badge>
                            <StatusBadge status={pt.status} />
                          </div>
                          {pt.status === "applied" && (
                            <div className="flex gap-1">
                              <form action={reviewParticipationAction}>
                                <input type="hidden" name="participation_id" value={pt.id} />
                                <input type="hidden" name="expected_status" value={pt.status} />
                                <input type="hidden" name="decision" value="approve" />
                                <SubmitButton size="sm">선발 승인</SubmitButton>
                              </form>
                              <ReasonDialog action={reviewParticipationAction} fields={{ participation_id: pt.id, expected_status: pt.status, decision: "reject" }}
                                label="반려" title="반려 사유 입력" placeholder="크리에이터에게 전할 사유를 적어 주세요" className="min-h-10 px-3 py-1" />
                            </div>
                          )}
                        </div>
                        {pt.deploy_link && (
                          <a href={pt.deploy_link} target="_blank" rel="noreferrer" className="mt-1 text-xs text-accent-600 underline block">
                            배포 링크 확인
                          </a>
                        )}
                        {pt.video_url && (
                          <a href={pt.video_url} target="_blank" rel="noreferrer" className="mt-1 text-xs text-accent-600 underline block">
                            제출 영상 확인
                          </a>
                        )}
                        {(pt.status === "deploy_submitted" || pt.status === "video_submitted") && (
                          <div className="flex gap-1 mt-2">
                            <form action={reviewParticipationAction}>
                              <input type="hidden" name="participation_id" value={pt.id} />
                              <input type="hidden" name="expected_status" value={pt.status} />
                              <input type="hidden" name="decision" value="approve" />
                              <SubmitButton size="sm">승인</SubmitButton>
                            </form>
                            <ReasonDialog action={reviewParticipationAction} fields={{ participation_id: pt.id, expected_status: pt.status, decision: "reject" }}
                                label="반려" title="반려 사유 입력" placeholder="크리에이터에게 전할 사유를 적어 주세요" className="min-h-10 px-3 py-1" />
                          </div>
                        )}
                        {pt.status === "video_approved" && (
                          <div className="mt-2">
                            <form action={reviewParticipationAction}>
                              <input type="hidden" name="participation_id" value={pt.id} />
                              <input type="hidden" name="expected_status" value={pt.status} />
                              <input type="hidden" name="decision" value="approve" />
                              <SubmitButton size="sm">완료 처리 (수익 지급)</SubmitButton>
                            </form>
                          </div>
                        )}
                        {pt.rejection_reason && (pt.status === "deploy_rejected" || pt.status === "video_rejected") && (
                          <p className="mt-1 text-xs text-red-600">반려 사유: {pt.rejection_reason}</p>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {["in_progress", "submitted", "recruiting", "published"].includes(c.status) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ConfirmDialog action={completeCampaignAction} fields={{ campaign_id: c.id }} label="캠페인 완료 처리" title="캠페인 완료" confirm="완료 처리"
                    className="min-h-10 border-accent-200 px-3 py-1 text-accent-700 hover:bg-accent-50"
                    description={`"${c.title}" 캠페인을 마칩니다. 결과물을 내지 않은 참여는 취소되고, 완료한 캠페인은 다시 모집할 수 없습니다.`} />
                  <span className="text-xs text-gray-500">지급하지 않은 예산 {formatKRW(unspentBudget(db, c))}은 광고 예산으로 돌아갑니다.</span>
                </div>
              )}

              <div className="mt-4 border-t border-gray-100 pt-4">
                <CampaignComments campaignId={c.id} initialComments={initialComments} />
              </div>
            </Card>
          );
        })
      )}
    </div>
  );
}
