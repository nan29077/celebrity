import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { CustomRequestStatus } from "@/lib/schema";
import { linkedRequest } from "@/lib/custom-requests";
import { cancelCustomRequestAction } from "@/lib/actions/custom-request-actions";
import { SubmitButton } from "@/components/form";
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
  { value: "in_progress", label: "진행중" },
  { value: "completed",   label: "완료" },
  { value: "cancelled",   label: "취소" },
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
      if (filter === "in_progress") return r.status === "in_progress" || r.status === "approved";
      if (filter === "completed") return r.status === "completed";
      if (filter === "cancelled") return r.status === "cancelled" || r.status === "rejected";
      return true;
    })
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <section>
      <div className="max-w-3xl">
        {/* 헤더 */}
        <div className="ws-title mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link aria-label="구매자 대시보드" href="/buyer/mypage" className="text-gray-500 hover:text-gray-600">
              <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="15 18 9 12 15 6" />
              </svg>
            </Link>
            <h1 className="text-xl font-bold text-gray-900">맞춤 의뢰 내역</h1>
          </div>
          <Link
            href="/buyer/custom-requests/new"
            className="flex items-center gap-1.5 rounded-xl bg-accent-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-accent-700 transition"
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            새 의뢰
          </Link>
        </div>

        {searchParams.done === "selected" && <p role="status" className="mb-4 rounded-xl bg-green-50 px-4 py-3 text-sm text-green-700">크리에이터를 선정했습니다. 작업비는 결과물을 승인할 때 지급됩니다.</p>}
        {searchParams.error === "points" && (
          <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">
            포인트가 부족합니다. <Link href="/buyer/points" className="font-bold underline">충전하기</Link>
          </p>
        )}
        {searchParams.error === "invalid" && <p role="alert" className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">이미 처리되었거나 선정할 수 없는 신청입니다.</p>}

        {/* 필터 탭 */}
        <div className="mb-4 flex gap-2 overflow-x-auto">
          {FILTER_OPTIONS.map((opt) => (
            <Link
              key={opt.value}
              href={opt.value === "all" ? "/buyer/custom-requests" : `/buyer/custom-requests?filter=${opt.value}`}
              className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-semibold transition ${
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
          <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center">
            <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 text-gray-500">
              <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2" />
              <rect x="9" y="3" width="6" height="4" rx="2" />
            </svg>
            <p className="text-sm text-gray-500">의뢰가 없습니다.</p>
            <Link
              href="/buyer/custom-requests/new"
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-accent-600 px-4 py-2 text-sm font-bold text-white hover:bg-accent-700 transition"
            >
              첫 의뢰 시작하기 →
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const cfg = STATUS_CONFIG[req.status];
              const linked = linkedRequest(db, req.id);
              const applications = linked ? db.custom_video_applications.filter((a) => a.request_id === linked.id) : [];
              const applicantCount = linked ? applications.length : req.applicantCount ?? 0;
              const deadline = req.deadline ? new Date(req.deadline).toLocaleDateString("ko-KR") : "-";
              const created = new Date(req.createdAt).toLocaleDateString("ko-KR");
              return (
                <div key={req.id} className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5">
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
                  <h3 className="text-sm font-bold text-gray-900">{req.title}</h3>
                  <p className="mt-1 text-xs text-gray-500 line-clamp-2">{req.publicDescription}</p>

                  {/* 하단 메타 */}
                  <div className="mt-3 flex items-center gap-4 flex-wrap text-xs text-gray-500">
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

                  {linked && <RequestProgress db={db} request={linked} />}
                  {(req.status === "pending" || req.status === "approved") && (
                    <form action={cancelCustomRequestAction.bind(null, req.id)} className="mt-4 text-right">
                      <SubmitButton size="sm" variant="outline">의뢰 취소</SubmitButton>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
