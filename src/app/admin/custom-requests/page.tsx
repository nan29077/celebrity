import { formatDateKo } from "@/lib/date";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { CustomRequestStatus } from "@/lib/schema";
import { SubmitButton } from "@/components/form";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { linkedRequest } from "@/lib/custom-requests";
import { approveCustomRequestAction, cancelCustomRequestAction, rejectCustomRequestAction } from "@/lib/actions/custom-request-actions";
import { PageHeader, Card, StatCard } from "@/components/ui";
import { ReasonDialog } from "@/components/reason-dialog";
import { AdminFilters } from "../filters";

const STATUS_CONFIG: Record<CustomRequestStatus, { label: string; cls: string }> = {
  pending:     { label: "검토 중",  cls: "bg-accent-50 text-accent-700 border border-accent-200" },
  approved:    { label: "승인됨",   cls: "bg-blue-50 text-blue-700 border border-blue-200" },
  rejected:    { label: "반려됨",   cls: "bg-red-50 text-red-700 border border-red-200" },
  in_progress: { label: "진행 중",   cls: "bg-green-50 text-green-700 border border-green-200" },
  completed:   { label: "완료",     cls: "bg-gray-100 text-gray-600 border border-gray-200" },
  cancelled:   { label: "취소됨",   cls: "bg-gray-100 text-gray-500 border border-gray-200" },
};

const FILTER_OPTIONS = [
  { value: "all",     label: "전체" },
  { value: "pending", label: "검토 중" },
  { value: "approved",label: "승인됨" },
  { value: "rejected",label: "반려됨" },
  { value: "in_progress", label: "진행 중" },
  { value: "completed",   label: "완료" },
  { value: "cancelled",   label: "취소됨" },
];

export default async function AdminCustomRequestsPage(
  props: {
    searchParams: Promise<{ filter?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  await requireRole("admin");
  const db = getDb();
  const filter = searchParams.filter ?? "all";

  const all = (db.custom_requests ?? [])
    .filter((r) => filter === "all" || r.status === filter)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const counts: Record<string, number> = { all: db.custom_requests?.length ?? 0 };
  for (const r of db.custom_requests ?? []) {
    counts[r.status] = (counts[r.status] ?? 0) + 1;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="맞춤 의뢰 승인"
        description="구매자가 제출한 맞춤 영상 제작 의뢰를 검토하고 승인/반려하세요"
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="검토 대기" value={(counts.pending ?? 0) + "건"} accent="pink" />
        <StatCard label="승인" value={(counts.approved ?? 0) + "건"} />
        <StatCard label="진행 중" value={(counts.in_progress ?? 0) + "건"} accent="yellow" />
        <StatCard label="완료" value={(counts.completed ?? 0) + "건"} accent="gray" />
      </div>

      <AdminFilters label="의뢰 상태" options={FILTER_OPTIONS.map(({ value, label }) => ({
        label, count: counts[value] ?? 0, active: filter === value,
        href: value === "all" ? "/admin/custom-requests" : `/admin/custom-requests?filter=${value}`,
      }))} />

      {/* 의뢰 목록 */}
      {all.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm text-gray-500">해당 조건의 의뢰가 없습니다.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {all.map((req) => {
            const cfg = STATUS_CONFIG[req.status];
            const linked = linkedRequest(db, req.id);
            const applicantCount = linked ? db.custom_video_applications.filter((a) => a.request_id === linked.id).length : req.applicantCount ?? 0;
            const buyer = db.profiles?.find((p) => p.id === req.buyerId);
            const deadline = req.deadline ? formatDateKo(req.deadline) : "-";
            const created  = formatDateKo(req.createdAt);

            return (
              <Card key={req.id} className="border-gray-200 bg-white">
                {/* 상단: 상태 + 플랫폼 + 날짜 */}
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>{cfg.label}</span>
                  {req.platforms.map((p) => (
                    <span key={p} className="rounded-full bg-gray-50 border border-gray-200 px-2 py-0.5 text-xs text-gray-500">{p}</span>
                  ))}
                  <span className="ml-auto text-xs text-gray-500">{created}</span>
                </div>

                {/* 의뢰 정보 */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <h3 className="font-semibold text-gray-900">{req.title}</h3>
                    <p className="mt-1 text-xs text-gray-500 line-clamp-2">{req.publicDescription}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span>브랜드: <span className="text-gray-500">{req.brandName}</span></span>
                      <span>업종: <span className="text-gray-500">{req.industry}</span></span>
                      <span>납기: <span className="text-gray-500">{deadline}</span></span>
                      <span>예산: <span className="text-accent-700 font-semibold">
                        {req.budgetAmount ? `${req.budgetAmount.toLocaleString()}원` : req.budgetRange}
                      </span></span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-gray-500 space-y-1">
                      <div>구매자: <span className="text-gray-500">{buyer?.name ?? "알 수 없음"}</span>
                        <span className="ml-2 text-gray-600">{buyer?.email}</span>
                      </div>
                      <div>담당자: <span className="text-gray-500">{req.contactName}</span>
                        <span className="ml-2 text-gray-600">{req.contactEmail}</span>
                      </div>
                      <div>영상 길이: <span className="text-gray-500">{req.videoLength}</span></div>
                      <div>납품 수량: <span className="text-gray-500">{req.deliveryCount}개</span></div>
                    </div>
                  </div>
                </div>

                {/* 크리에이티브 요약 */}
                {(req.videoStyle.length > 0 || req.tone.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {req.videoStyle.map((s) => (
                      <span key={s} className="rounded-full bg-blue-50 border border-blue-500/20 px-2 py-0.5 text-xs text-blue-700">{s}</span>
                    ))}
                    {req.tone.map((t) => (
                      <span key={t} className="rounded-full bg-purple-50 border border-purple-500/20 px-2 py-0.5 text-xs text-purple-700">{t}</span>
                    ))}
                  </div>
                )}

                {(req.detailDescription || !!req.attachments?.length) && (
                  <details className="mt-3 rounded-xl bg-gray-50 px-4 text-sm text-gray-700">
                    <summary className="min-h-11 cursor-pointer py-3 font-semibold">작업자 전용 가이드와 첨부</summary>
                    {req.detailDescription && <p className="whitespace-pre-line break-words pb-3">{req.detailDescription}</p>}
                    {req.attachments?.map((file) => (
                      <a key={file.url} href={file.url} target="_blank" rel="noreferrer" className="block break-all pb-3 font-semibold text-accent-700 underline">{file.name}</a>
                    ))}
                  </details>
                )}

                {req.status === "rejected" && req.rejectReason && <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">반려 사유: {req.rejectReason}</p>}

                {/* 액션 버튼 (검토 중인 경우만) */}
                {req.status === "pending" && (
                  <div className="mt-4 flex flex-wrap gap-2 pt-3 border-t border-gray-200">
                    <ReasonDialog action={rejectCustomRequestAction} fields={{ request_id: req.id }} label="반려" title="의뢰 반려 사유"
                      description="구매자에게 그대로 보입니다. 고쳐서 다시 의뢰할 수 있게 적어 주세요." placeholder="예: 납기일이 촉박합니다. 일주일 이상으로 다시 신청해 주세요." confirm="반려하기" />
                    <form action={async () => {
                      "use server";
                      await approveCustomRequestAction(req.id);
                    }}>
                      <button type="submit" className="brand-primary min-h-11 px-4 py-2 text-sm font-bold">
                        승인하고 공개
                      </button>
                    </form>
                    <div className="ml-auto flex items-center gap-1 text-xs text-gray-600">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
                        <path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
                      </svg>
                      신청자 {applicantCount}명
                    </div>
                  </div>
                )}
                {(req.status === "approved" || (req.status === "in_progress" && linked)) && (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-gray-200 pt-3">
                    {!linked && (
                      <form action={approveCustomRequestAction.bind(null, req.id)}>
                        <SubmitButton size="sm">크리에이터에게 공개</SubmitButton>
                      </form>
                    )}
                    <ConfirmDialog action={cancelCustomRequestAction.bind(null, req.id)} fields={{}} title="의뢰 취소" confirm="취소하기" className="min-h-10 px-3 py-1"
                      label={linked?.escrow_amount ? "취소하고 작업비 환불" : "의뢰 취소"}
                      description={linked?.escrow_amount
                        ? `작업을 중단하고 예치한 작업비 ${linked.escrow_amount.toLocaleString("ko-KR")}P를 구매자에게 돌려줍니다. 되돌릴 수 없습니다.`
                        : "공개한 의뢰를 취소하고 신청한 크리에이터에게 알립니다. 되돌릴 수 없습니다."} />
                    <span className="ml-auto text-xs text-gray-600">신청자 {applicantCount}명</span>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
