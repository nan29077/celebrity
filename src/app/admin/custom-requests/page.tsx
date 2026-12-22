import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { CustomRequestStatus } from "@/lib/schema";
import { approveCustomRequestAction, rejectCustomRequestAction } from "@/lib/actions/custom-request-actions";
import { PageHeader, Card } from "@/components/ui";

const STATUS_CONFIG: Record<CustomRequestStatus, { label: string; cls: string }> = {
  pending:     { label: "검토 중",  cls: "bg-accent-50 text-accent-700 border border-accent-200" },
  approved:    { label: "승인됨",   cls: "bg-blue-50 text-blue-700 border border-blue-200" },
  rejected:    { label: "반려됨",   cls: "bg-red-50 text-red-700 border border-red-200" },
  in_progress: { label: "진행중",   cls: "bg-green-50 text-green-700 border border-green-200" },
  completed:   { label: "완료",     cls: "bg-gray-100 text-gray-600 border border-gray-200" },
  cancelled:   { label: "취소됨",   cls: "bg-gray-100 text-gray-400 border border-gray-200" },
};

const FILTER_OPTIONS = [
  { value: "all",     label: "전체" },
  { value: "pending", label: "검토 중" },
  { value: "approved",label: "승인됨" },
  { value: "rejected",label: "반려됨" },
  { value: "in_progress", label: "진행중" },
  { value: "completed",   label: "완료" },
];

export default function AdminCustomRequestsPage({
  searchParams,
}: {
  searchParams: { filter?: string };
}) {
  requireRole("admin");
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
        title="맞춤 의뢰 관리"
        description="구매자가 제출한 맞춤 영상 제작 의뢰를 검토하고 승인/반려하세요"
      />

      {/* 통계 카드 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {[
          { k: "pending",     label: "검토 대기", color: "text-accent-400" },
          { k: "approved",    label: "승인",       color: "text-blue-400" },
          { k: "in_progress", label: "진행중",     color: "text-green-400" },
          { k: "completed",   label: "완료",       color: "text-gray-400" },
        ].map(({ k, label, color }) => (
          <div key={k} className="rounded-xl border border-gray-800 bg-gray-900 p-4 text-center">
            <div className={`text-2xl font-extrabold ${color}`}>{counts[k] ?? 0}</div>
            <div className="mt-0.5 text-xs text-gray-400">{label}</div>
          </div>
        ))}
      </div>

      {/* 필터 탭 */}
      <div className="flex gap-1 flex-wrap">
        {FILTER_OPTIONS.map((opt) => (
          <a
            key={opt.value}
            href={opt.value === "all" ? "/admin/custom-requests" : `/admin/custom-requests?filter=${opt.value}`}
            className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
              filter === opt.value
                ? "bg-accent-400 text-black"
                : "border border-gray-700 text-gray-400 hover:border-gray-500"
            }`}
          >
            {opt.label}
            {counts[opt.value] !== undefined && counts[opt.value] > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-xs ${
                filter === opt.value ? "bg-black/20" : "bg-gray-800 text-gray-500"
              }`}>{counts[opt.value]}</span>
            )}
          </a>
        ))}
      </div>

      {/* 의뢰 목록 */}
      {all.length === 0 ? (
        <Card className="py-12 text-center">
          <p className="text-sm text-gray-500">해당 조건의 의뢰가 없습니다.</p>
        </Card>
      ) : (
        <div className="space-y-3">
          {all.map((req) => {
            const cfg = STATUS_CONFIG[req.status];
            const buyer = db.profiles?.find((p) => p.id === req.buyerId);
            const deadline = req.deadline ? new Date(req.deadline).toLocaleDateString("ko-KR") : "-";
            const created  = new Date(req.createdAt).toLocaleDateString("ko-KR");

            return (
              <Card key={req.id} className="border-gray-800 bg-gray-900">
                {/* 상단: 상태 + 플랫폼 + 날짜 */}
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>{cfg.label}</span>
                  {req.platforms.map((p) => (
                    <span key={p} className="rounded-full bg-gray-800 border border-gray-700 px-2 py-0.5 text-xs text-gray-300">{p}</span>
                  ))}
                  <span className="ml-auto text-xs text-gray-500">{created}</span>
                </div>

                {/* 의뢰 정보 */}
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <h3 className="font-semibold text-white">{req.title}</h3>
                    <p className="mt-1 text-xs text-gray-400 line-clamp-2">{req.publicDescription}</p>
                    <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500">
                      <span>브랜드: <span className="text-gray-300">{req.brandName}</span></span>
                      <span>업종: <span className="text-gray-300">{req.industry}</span></span>
                      <span>납기: <span className="text-gray-300">{deadline}</span></span>
                      <span>예산: <span className="text-accent-400 font-semibold">
                        {req.budgetAmount ? `${req.budgetAmount.toLocaleString()}원` : req.budgetRange}
                      </span></span>
                    </div>
                  </div>

                  <div>
                    <div className="text-xs text-gray-500 space-y-1">
                      <div>구매자: <span className="text-gray-300">{buyer?.name ?? "알 수 없음"}</span>
                        <span className="ml-2 text-gray-600">{buyer?.email}</span>
                      </div>
                      <div>담당자: <span className="text-gray-300">{req.contactName}</span>
                        <span className="ml-2 text-gray-600">{req.contactEmail}</span>
                      </div>
                      <div>영상 길이: <span className="text-gray-300">{req.videoLength}</span></div>
                      <div>납품 수량: <span className="text-gray-300">{req.deliveryCount}개</span></div>
                    </div>
                  </div>
                </div>

                {/* 크리에이티브 요약 */}
                {(req.videoStyle.length > 0 || req.tone.length > 0) && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {req.videoStyle.map((s) => (
                      <span key={s} className="rounded-full bg-blue-500/10 border border-blue-500/20 px-2 py-0.5 text-xs text-blue-400">{s}</span>
                    ))}
                    {req.tone.map((t) => (
                      <span key={t} className="rounded-full bg-purple-500/10 border border-purple-500/20 px-2 py-0.5 text-xs text-purple-400">{t}</span>
                    ))}
                  </div>
                )}

                {/* 액션 버튼 (검토 중인 경우만) */}
                {req.status === "pending" && (
                  <div className="mt-4 flex gap-2 pt-3 border-t border-gray-800">
                    <form action={async () => {
                      "use server";
                      await rejectCustomRequestAction(req.id);
                    }}>
                      <button type="submit" className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-2 text-xs font-semibold text-red-400 hover:bg-red-500/20 transition">
                        반려
                      </button>
                    </form>
                    <form action={async () => {
                      "use server";
                      await approveCustomRequestAction(req.id);
                    }}>
                      <button type="submit" className="rounded-xl bg-accent-400 px-4 py-2 text-xs font-bold text-black hover:bg-accent-500 transition">
                        승인
                      </button>
                    </form>
                    <div className="ml-auto flex items-center gap-1 text-xs text-gray-600">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
                        <path d="M23 21v-2a4 4 0 00-3-3.87"/><path d="M16 3.13a4 4 0 010 7.75"/>
                      </svg>
                      신청자 {req.applicantCount ?? 0}명
                    </div>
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
