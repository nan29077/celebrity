import { formatDateKo } from "@/lib/date";
import Link from "next/link";
import { Plus } from "lucide-react";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { CustomRequestStatus } from "@/lib/schema";
import { linkedRequest } from "@/lib/custom-requests";
import { cancelCustomRequestAction } from "@/lib/actions/custom-request-actions";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { RequestProgress } from "@/components/requests/request-progress";

const STATUS_CONFIG: Record<CustomRequestStatus, { label: string; cls: string }> = {
  pending:     { label: "검토 중",  cls: "bg-accent-50 text-accent-700 border border-accent-200" },
  approved:    { label: "승인됨",   cls: "bg-blue-50 text-blue-700 border border-blue-200" },
  rejected:    { label: "반려됨",   cls: "bg-red-50 text-red-700 border border-red-200" },
  in_progress: { label: "진행중",   cls: "bg-green-50 text-green-700 border border-green-200" },
  completed:   { label: "완료",     cls: "bg-gray-100 text-gray-600 border border-gray-200" },
  cancelled:   { label: "취소됨",   cls: "bg-gray-100 text-gray-500 border border-gray-200" },
};

const PLATFORM_COLORS: Record<string, string> = {
  TikTok:    "bg-gray-900 text-white",
  Instagram: "bg-pink-500 text-white",
  YouTube:   "bg-red-500 text-white",
  Facebook:  "bg-blue-600 text-white",
};

const FILTER_OPTIONS = [
  { value: "all",         label: "전체" },
  { value: "pending",     label: "검토 중" },
  { value: "in_progress", label: "진행중" },
  { value: "completed",   label: "완료" },
  { value: "cancelled",   label: "취소·반려" },
];

export default async function BuyerCustomRequestsPage(
  props: {
    searchParams: Promise<{ filter?: string; error?: string; done?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const user = await requireRole("buyer");
  const db = getDb();
  const filter = searchParams.filter ?? "all";

  const requests = (db.custom_requests ?? [])
    .filter((r) => r.buyerId === user.id)
    .filter((r) => {
      if (filter === "pending") return r.status === "pending";
      if (filter === "in_progress") return r.status === "in_progress" || r.status === "approved";
      if (filter === "completed") return r.status === "completed";
      if (filter === "cancelled") return r.status === "cancelled" || r.status === "rejected";
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <section>
      <PageHeader
        title="맞춤 의뢰 내역"
        description="영상 제작 의뢰의 진행 상태와 납기일을 확인하세요."
        action={
          <div className="flex flex-wrap gap-2">
            <LinkButton href="/buyer/mypage" variant="outline">구매자 대시보드</LinkButton>
            <LinkButton href="/buyer/custom-requests/new"><Plus size={16} />새 의뢰</LinkButton>
          </div>
        }
      />

      {searchParams.done === "selected" && <p role="status" className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">크리에이터를 선정했습니다. 작업비는 결과물을 승인할 때 지급됩니다.</p>}
      {searchParams.error === "points" && (
        <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
          포인트가 부족합니다. <Link href="/buyer/points" className="font-bold underline">충전하기</Link>
        </p>
      )}
      {searchParams.error === "inactive" && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">지금은 활동하지 않는 크리에이터입니다. 다른 신청자를 선택해 주세요.</p>}
      {searchParams.error === "invalid" && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">이미 처리되었거나 선정할 수 없는 신청입니다.</p>}

      {/* 필터 탭 */}
      <div className="mb-4 grid grid-cols-3 gap-1.5 sm:flex sm:gap-2">
        {FILTER_OPTIONS.map((opt) => (
          <Link
            key={opt.value}
            href={opt.value === "all" ? "/buyer/custom-requests" : `/buyer/custom-requests?filter=${opt.value}`}
            aria-current={filter === opt.value ? "page" : undefined}
            className={`inline-flex min-h-11 items-center justify-center rounded-full px-1 text-sm font-semibold transition sm:px-5 ${
              filter === opt.value
                ? "bg-accent-600 text-white"
                : "bg-white border border-gray-200 text-gray-600 hover:border-accent-300"
            }`}
          >
            {opt.label}
          </Link>
        ))}
      </div>

      {/* 의뢰 카드 목록 */}
      {requests.length === 0 ? (
        <EmptyState
          title={filter === "all" ? "아직 의뢰한 영상이 없습니다." : "이 상태의 의뢰가 없습니다."}
          action={filter === "all"
            ? <LinkButton href="/buyer/custom-requests/new">첫 의뢰 시작하기</LinkButton>
            : <LinkButton href="/buyer/custom-requests" variant="outline">전체 내역 보기</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {requests.map((req) => {
            const cfg = STATUS_CONFIG[req.status];
            const linked = linkedRequest(db, req.id);
            const applications = linked ? db.custom_video_applications.filter((a) => a.request_id === linked.id) : [];
            const applicantCount = linked ? applications.length : req.applicantCount ?? 0;
            const deadline = req.deadline ? formatDateKo(req.deadline) : "-";
            const created = formatDateKo(req.createdAt);
            return (
              <div key={req.id} className="ws-card border border-gray-200 bg-white p-5">
                {/* 상단 행: 플랫폼 뱃지 + 상태 뱃지 */}
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  {req.platforms.map((p) => (
                    <span key={p} className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${PLATFORM_COLORS[p] ?? "bg-gray-800 text-white"}`}>
                      {p}
                    </span>
                  ))}
                  <span className="text-xs text-gray-500">{req.category}</span>
                  <span className={`ml-auto rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
                    {cfg.label}
                  </span>
                </div>

                {/* 제목 */}
                <h3 className="text-base font-bold text-gray-900">{req.title}</h3>
                <p className="mt-1 text-sm text-gray-500 line-clamp-2">{req.publicDescription}</p>

                {/* 하단 메타 */}
                <div className="mt-3 flex items-center gap-x-4 gap-y-2 flex-wrap text-xs text-gray-500">
                  {req.budgetAmount && (
                    <span className="font-semibold text-gray-700">
                      {req.budgetAmount.toLocaleString()}원
                    </span>
                  )}
                  <span>납기: {deadline}</span>
                  <span>등록: {created}</span>
                  {applicantCount > 0 && (
                    <span className="flex items-center gap-1 text-blue-600 font-semibold">
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2" />
                        <circle cx="9" cy="7" r="4" />
                        <path d="M23 21v-2a4 4 0 00-3-3.87" />
                        <path d="M16 3.13a4 4 0 010 7.75" />
                      </svg>
                      신청자 {applicantCount}명
                    </span>
                  )}
                </div>

                {req.status === "rejected" && (
                  <p className="mt-3 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
                    {req.rejectReason ? `반려 사유: ${req.rejectReason}` : "운영팀이 의뢰를 반려했습니다. 자세한 이유는 문의하기로 물어봐 주세요."}
                  </p>
                )}
                {linked && <RequestProgress db={db} request={linked} />}
                {(req.status === "pending" || req.status === "approved") && (
                  <div className="mt-4 text-right">
                    <ConfirmDialog action={cancelCustomRequestAction.bind(null, req.id)} fields={{}} label="의뢰 취소" title="의뢰 취소" confirm="취소하기"
                      className="min-h-10 px-3 py-1" description="취소한 의뢰는 다시 열 수 없습니다. 필요하면 새로 의뢰해 주세요." />
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
