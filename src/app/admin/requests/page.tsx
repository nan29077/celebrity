import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { ReasonDialog } from "@/components/reason-dialog";
import { overdueReview } from "@/lib/alerts";
import { formatKRW } from "@/lib/money";
import { nameOf } from "@/lib/queries";
import { PLATFORM_LABELS } from "@/lib/schema";
import { acceptApplicationAction, reviewDeliveryAction } from "@/lib/actions/request-actions";

export const dynamic = "force-dynamic";

const STATUS_LABELS: Record<string, string> = {
  open: "모집중",
  in_progress: "진행중",
  submitted: "제출됨",
  completed: "완료",
  cancelled: "취소",
  revision_requested: "수정 요청",
  approved: "승인됨",
  paid: "지급됨",
  assigned: "배정됨",
};

const STATUS_COLORS: Record<string, string> = {
  open: "bg-green-100 text-green-700",
  in_progress: "bg-blue-100 text-blue-700",
  submitted: "bg-yellow-100 text-yellow-700",
  completed: "bg-gray-200 text-gray-600",
  cancelled: "bg-red-100 text-red-700",
  revision_requested: "bg-orange-100 text-orange-700",
  approved: "bg-emerald-100 text-emerald-700",
};

function DeadlineCountdown({ deadline }: { deadline: string }) {
  const now = new Date();
  const end = new Date(deadline);
  const diffMs = end.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return <span className="text-xs text-red-500 font-semibold">마감됨</span>;
  if (diffDays <= 7) {
    return <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">D-{diffDays} 임박</span>;
  }
  return <span className="text-xs text-gray-500">{end.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })} 마감</span>;
}

export default async function AdminRequestsPage() {
  await requireAdmin();
  const db = getDb();
  const requests = [...db.custom_video_requests].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));

  return (
    <div className="space-y-4">
      <PageHeader title="의뢰 진행·결과물" description="영상 제작 의뢰 진행 현황, 크리에이터 제출물 검수" />
      {requests.length === 0 ? (
        <EmptyState title="제작 의뢰가 없습니다" />
      ) : (
        requests.map((r) => {
          const deliveries = db.custom_video_deliveries.filter((d) => d.request_id === r.id).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
          const applications = db.custom_video_applications.filter((a) => a.request_id === r.id && a.status === "applied");
          const deadline = r.deadline ?? r.due_date;
          const statusColor = STATUS_COLORS[r.status] ?? "bg-gray-100 text-gray-600";
          const statusLabel = STATUS_LABELS[r.status] ?? r.status;
          const maxC = r.max_creators;
          const curS = r.current_submissions ?? 0;

          return (
            <div key={r.id} className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm">
              {/* Header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="w-full min-w-0 sm:flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1">
                    <span className={["inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", statusColor].join(" ")}>
                      {statusLabel}
                    </span>
                    <span className="text-xs text-gray-500">{PLATFORM_LABELS[r.platform]}</span>
                    {deadline && <DeadlineCountdown deadline={deadline} />}
                    {r.status === "submitted" && r.custom_request_id && (
                      <span className="text-xs font-semibold text-gray-600">{overdueReview(r.updated_at) ? "구매자가 7일 넘게 확인하지 않았습니다" : "구매자 확인 대기"}</span>
                    )}
                  </div>
                  <h3 className="font-bold text-gray-900">{r.title}</h3>
                  <p className="mt-0.5 text-sm text-gray-500 line-clamp-2">{r.requirements}</p>
                </div>
                <div className="flex w-full items-center justify-between sm:block sm:w-auto sm:text-right">
                  <div className="text-sm text-gray-500">{r.escrow_amount ? "확정 작업비" : "예산"}</div>
                  <div className="text-lg font-bold text-accent-600">{r.escrow_amount ? formatKRW(r.escrow_amount) : r.budget ? formatKRW(r.budget) : "금액 제안"}</div>
                </div>
              </div>

              {/* Info row */}
              <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
                <div className="flex gap-1.5">
                  <span className="text-gray-500">의뢰자</span>
                  <span className="font-medium text-gray-800">
                    {r.requester_company ?? nameOf(db, r.buyer_id)}
                    {r.requester_name && ` (${r.requester_name})`}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  <span className="text-gray-500">작업자</span>
                  <span className="font-medium text-gray-800">{nameOf(db, r.assigned_creator_id)}</span>
                </div>
                {maxC != null && (
                  <div className="flex gap-1.5">
                    <span className="text-gray-500">진행</span>
                    <span className="font-medium text-gray-800">{curS}/{maxC}명</span>
                  </div>
                )}
                {r.reference_url && (
                  <a href={r.reference_url} target="_blank" rel="noreferrer" className="text-accent-700 underline text-sm">
                    참고 자료
                  </a>
                )}
              </div>

              {/* Progress bar */}
              {maxC != null && (
                <div className="mt-3">
                  <div className="w-full rounded-full bg-gray-100 h-1.5 overflow-hidden">
                    <div
                      className="h-1.5 rounded-full bg-gradient-to-r from-rose-400 to-accent-600 transition-all"
                      style={{ width: `${Math.min(100, Math.round((curS / maxC) * 100))}%` }}
                    />
                  </div>
                </div>
              )}

              {/* 신청자. 맞춤 의뢰는 작업비를 내는 구매자가 직접 고른다. */}
              {r.status === "open" && applications.length > 0 && (
                <div className="mt-4 space-y-2 border-t border-gray-100 pt-3">
                  <div className="text-sm font-semibold text-gray-700">신청자 ({applications.length})</div>
                  {applications.map((a) => (
                    <form key={a.id} action={acceptApplicationAction} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 px-4 py-3 text-sm">
                      <input type="hidden" name="application_id" value={a.id} />
                      <div className="min-w-0 flex-1">
                        <strong>{nameOf(db, a.creator_id)}</strong> · {formatKRW(a.proposed_price ?? r.budget)}
                        <p className="break-words text-gray-600">{a.proposal_message}</p>
                      </div>
                      {r.custom_request_id ? <span className="text-xs text-gray-600">구매자 선정 대기</span>
                        : !db.profiles.some((p) => p.id === a.creator_id && p.status === "active" && p.is_partner) ? <span className="text-xs text-gray-600">지금은 활동하지 않는 회원</span>
                        : <SubmitButton size="sm">선정</SubmitButton>}
                    </form>
                  ))}
                </div>
              )}

              {/* Deliveries */}
              {deliveries.length > 0 && (
                <div className="mt-4 border-t border-gray-100 pt-3">
                  <div className="mb-2 text-sm font-semibold text-gray-700">제출된 결과물 ({deliveries.length})</div>
                  <div className="space-y-2">
                    {deliveries.map((d) => (
                      <div key={d.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gray-100 bg-gray-50 px-4 py-3">
                        <div className="w-full min-w-0 sm:flex-1">
                          <div className="flex flex-wrap items-center gap-2 mb-0.5">
                            <span className="text-sm font-medium text-gray-800">{nameOf(db, d.creator_id)}</span>
                            <span className={["inline-flex items-center rounded-full px-2 py-0.5 text-xs font-semibold", STATUS_COLORS[d.status] ?? "bg-gray-100 text-gray-600"].join(" ")}>
                              {STATUS_LABELS[d.status] ?? d.status}
                            </span>
                          </div>
                          {d.video_url && (
                            <a href={d.video_url} target="_blank" rel="noreferrer" className="text-sm text-accent-700 underline break-all block max-w-full">
                              {d.video_url.startsWith("/uploads/") ? "업로드된 파일 보기" : d.video_url}
                            </a>
                          )}
                          {d.message && <p className="text-xs text-gray-500 mt-0.5">{d.message}</p>}
                          {d.review_note && <p className="mt-0.5 text-xs text-gray-600">수정 요청 내용: {d.review_note}</p>}
                        </div>
                        {d.status === "submitted" && r.status === "submitted" && (
                          <div className="flex gap-1 shrink-0">
                            <form action={reviewDeliveryAction}>
                              <input type="hidden" name="delivery_id" value={d.id} />
                              <input type="hidden" name="decision" value="approve" />
                              <SubmitButton size="sm">승인</SubmitButton>
                            </form>
                            <ReasonDialog action={reviewDeliveryAction} fields={{ delivery_id: d.id, decision: "revision" }} label="수정요청" title="수정할 내용"
                              placeholder="크리에이터에게 전할 내용을 적어 주세요" confirm="수정 요청 보내기" className="min-h-10 px-3 py-1" />
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })
      )}
    </div>
  );
}
