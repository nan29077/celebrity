"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { CustomVideoRequest, CustomVideoApplication } from "@/lib/schema";
import { formatKRW } from "@/lib/money";
import { RequestDetailModal } from "@/components/requests/request-detail-modal";
import { IconClipboardList as ClipboardList, IconVideo as Video } from "@/components/icons";

const PLATFORM_LABELS: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
};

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

const APPLICATION_LABELS = { applied: "선정 대기", accepted: "선정됨", rejected: "미선정", cancelled: "의뢰 취소" };

const STATUS_COLORS: Record<string, string> = {
  open: "bg-green-100 text-green-700",
  in_progress: "bg-blue-100 text-blue-700",
  submitted: "bg-yellow-100 text-yellow-700",
  completed: "bg-gray-200 text-gray-600",
  cancelled: "bg-red-100 text-red-700",
  revision_requested: "bg-orange-100 text-orange-700",
  approved: "bg-green-100 text-green-700",
  paid: "bg-emerald-100 text-emerald-700",
  assigned: "bg-indigo-100 text-indigo-700",
};

function DeadlineCountdown({ deadline }: { deadline: string }) {
  const now = new Date();
  const end = new Date(deadline);
  const diffMs = end.getTime() - now.getTime();
  const diffDays = Math.ceil(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return <span className="inline-flex items-center rounded-full bg-gray-200 px-2 py-0.5 text-xs font-semibold text-gray-500">마감</span>;
  }
  if (diffDays <= 7) {
    return (
      <span className="inline-flex items-center rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-700">
        D-{diffDays} 임박
      </span>
    );
  }
  return (
    <span className="text-xs text-gray-500">
      {end.toLocaleDateString("ko-KR", { timeZone: "Asia/Seoul" })} 마감
    </span>
  );
}

interface Props {
  openRequests: CustomVideoRequest[];
  myWork: CustomVideoRequest[];
  applied: CustomVideoRequest[];
  myApplied: CustomVideoApplication[];
  userId: string;
  initialTab?: string;
}

export function CreatorRequestsUI({ openRequests, myWork, applied, myApplied, userId, initialTab }: Props) {
  const router = useRouter();
  const [selectedRequest, setSelectedRequest] = useState<CustomVideoRequest | null>(null);
  const startTab = initialTab === "my" ? "my" : "available";
  const [tab, setTab] = useState<"available" | "my">(startTab);
  useEffect(() => setTab(startTab), [startTab]);

  return (
    <div>
      {/* Tab */}
      <div className="mb-5 flex gap-1 rounded-full border border-gray-200 bg-white p-1 sm:max-w-md">
        {(["available", "my"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            aria-pressed={tab === t}
            className={[
              "min-h-11 flex-1 rounded-full py-2 text-sm font-semibold transition-colors",
              tab === t ? "bg-accent-50 text-accent-700" : "text-gray-500 hover:text-gray-700",
            ].join(" ")}
          >
            {t === "available"
              ? `참여 가능 (${openRequests.length})`
              : `내 신청·작업 (${myWork.length + applied.length})`}
          </button>
        ))}
      </div>

      {tab === "available" && (
        <>
          {openRequests.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-14 text-center text-gray-500">
              <ClipboardList size={32} className="mx-auto mb-2 opacity-40" strokeWidth={1.5} />
              <div className="font-semibold">참여 가능한 의뢰가 없습니다</div>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {openRequests.map((r) => (
                <RequestCard
                  key={r.id}
                  request={r}
                  myApplied={myApplied}
                  onDetail={() => setSelectedRequest(r)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {tab === "my" && (
        <>
          {myWork.length + applied.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-14 text-center text-gray-500">
              <Video size={32} className="mx-auto mb-2 opacity-40" strokeWidth={1.5} />
              <div className="font-semibold">신청하거나 배정된 작업이 없습니다</div>
            </div>
          ) : (
            <div className="space-y-3">
              {[...myWork, ...applied].map((r) => (
                <RequestCard
                  key={r.id}
                  request={r}
                  myApplied={myApplied}
                  onDetail={() => setSelectedRequest(r)}
                  isMyWork={r.assigned_creator_id === userId}
                />
              ))}
            </div>
          )}
        </>
      )}

      {selectedRequest && (
        <RequestDetailModal
          request={selectedRequest}
          canApply={selectedRequest.status === "open" && !myApplied.some((a) => a.request_id === selectedRequest.id)}
          isAssignedCreator={selectedRequest.assigned_creator_id === userId}
          onClose={() => setSelectedRequest(null)}
          onSubmitSuccess={() => {
            setSelectedRequest(null);
            setTab("my");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}

function RequestCard({
  request: r,
  myApplied,
  onDetail,
  isMyWork,
}: {
  request: CustomVideoRequest;
  myApplied: CustomVideoApplication[];
  onDetail: () => void;
  isMyWork?: boolean;
}) {
  const deadline = r.deadline ?? r.due_date;
  const maxC = r.max_creators;
  const curS = r.current_submissions ?? 0;
  const progress = maxC ? Math.min(100, Math.round((curS / maxC) * 100)) : 0;
  const statusLabel = STATUS_LABELS[r.status] ?? r.status;
  const statusColor = STATUS_COLORS[r.status] ?? "bg-gray-100 text-gray-600";
  const application = myApplied.find((a) => a.request_id === r.id);
  // 선정된 뒤에는 의뢰 예산이 아니라 합의한 금액을 받는다.
  const price = r.escrow_amount ?? (application?.status === "accepted" ? application.proposed_price : null) ?? r.budget;

  return (
    <div className="ws-card border border-gray-200 bg-white p-5">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
            <span className={["inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold", statusColor].join(" ")}>
              {statusLabel}
            </span>
            <span className="text-xs text-gray-500">{PLATFORM_LABELS[r.platform]}</span>
            {deadline && <DeadlineCountdown deadline={deadline} />}
          </div>
          <h3 className="font-bold text-gray-900 leading-tight">{r.title}</h3>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2 sm:block sm:text-right">
          <div className="text-base font-bold text-accent-600">{price ? formatKRW(price) : "금액 제안"}</div>
          <div className="text-xs text-gray-500">{r.duration_seconds}초</div>
        </div>
      </div>

      {/* Requester info */}
      {r.requester_company && (
        <div className="mb-2 flex flex-wrap items-center gap-1.5">
          <span className="text-xs text-gray-500">의뢰자:</span>
          <span className="text-xs font-medium text-gray-700">{r.requester_company}</span>
          {r.requester_name && <span className="text-xs text-gray-500">({r.requester_name})</span>}
        </div>
      )}

      <p className="text-sm text-gray-500 line-clamp-2 mb-3">{r.requirements}</p>
      {isMyWork && r.review_note && <p className="mb-3 line-clamp-3 rounded-xl bg-orange-50 px-3 py-2 text-sm text-orange-900">수정 요청: {r.review_note}</p>}

      {/* Progress bar */}
      {maxC != null && (
        <div className="mb-3">
          <div className="flex items-center justify-between mb-1">
            <span className="text-xs font-semibold text-gray-500">참여 현황</span>
            <span className="text-xs text-gray-500">{curS}/{maxC}명</span>
          </div>
          <div className="w-full rounded-full bg-gray-100 h-1.5 overflow-hidden">
            <div
              className="h-1.5 rounded-full bg-gradient-to-r from-rose-400 to-accent-600 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      <div className="flex items-center gap-2">
        <button
          onClick={onDetail}
          className="min-h-11 flex-1 rounded-full border border-gray-200 bg-white py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
        >
          상세보기
        </button>
        {isMyWork && ["in_progress", "revision_requested"].includes(r.status) && (
          <button
            onClick={onDetail}
            className="brand-primary min-h-11 flex-1 py-2 text-sm font-semibold"
          >
            결과물 제출
          </button>
        )}
        {!isMyWork && (
          application ? (
            <span className="flex-1 rounded-xl bg-gray-100 py-2 text-center text-sm font-semibold text-gray-600">
              {APPLICATION_LABELS[application.status]}
            </span>
          ) : (
            <button onClick={onDetail} className="brand-primary min-h-11 flex-1 py-2 text-sm font-semibold">
              신청하기
            </button>
          )
        )}
      </div>
    </div>
  );
}
