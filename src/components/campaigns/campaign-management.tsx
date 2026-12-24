"use client";

import { useState, useTransition } from "react";
import { Dialog } from "@/components/ui/dialog";
import type { AdCampaign, CampaignParticipation, CampaignDirectMessage } from "@/lib/schema";
import { formatKRW } from "@/lib/money";
import { refreshAlerts } from "@/lib/alert-event";
import { PLATFORM_LABELS } from "@/lib/schema";
import { CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import { DirectMessageThread } from "@/components/campaigns/direct-message-thread";
import { ParticipationCommentThread } from "@/components/campaigns/participation-comment-thread";
import {
  IconChevronDown,
  IconChevronRight,
  IconVideo,
  IconLink,
  IconCheck,
  IconX,
  IconMessageSquare,
  IconDownload,
  IconEye,
  IconClock,
  IconPlus,
  IconBarChart,
} from "@/components/icons";

// ─── 타입 ──────────────────────────────────────────────────────────────────

export interface ManagedCampaignRow {
  campaign: AdCampaign;
  participations: {
    participation: CampaignParticipation;
    creatorName: string;
    directMessages: CampaignDirectMessage[];
  }[];
}

interface Props {
  rows: ManagedCampaignRow[];
  adminId: string;
  adminName: string;
}

// ─── 상수 ──────────────────────────────────────────────────────────────────

const PENDING_STATUSES = new Set(["draft", "point_pending", "paid", "admin_review"]);
const ACTIVE_STATUSES = new Set(["published", "recruiting", "in_progress", "active", "submitted", "completed"]);

const CAMPAIGN_STATUS_LABELS: Record<string, string> = {
  draft: "초안",
  point_pending: "포인트 결제 대기",
  paid: "결제 완료",
  admin_review: "관리자 검토 중",
  published: "게시됨",
  recruiting: "모집 중",
  in_progress: "진행 중",
  active: "활성",
  submitted: "제출됨",
  completed: "완료",
  rejected: "반려",
  cancelled: "취소",
  refunded: "환불",
};

const CAMPAIGN_STATUS_COLOR: Record<string, string> = {
  draft: "bg-gray-100 text-gray-600",
  point_pending: "bg-yellow-100 text-yellow-700",
  paid: "bg-blue-100 text-blue-700",
  admin_review: "bg-orange-100 text-orange-700",
  published: "bg-green-100 text-green-700",
  recruiting: "bg-emerald-100 text-emerald-700",
  in_progress: "bg-accent-100 text-accent-700",
  active: "bg-accent-100 text-accent-700",
  submitted: "bg-purple-100 text-purple-700",
  completed: "bg-gray-200 text-gray-600",
  rejected: "bg-red-100 text-red-700",
  cancelled: "bg-red-100 text-red-600",
};

const PARTICIPATION_STATUS_LABELS: Record<string, string> = {
  applied: "신청",
  accepted: "선발됨",
  video_submitted: "영상 제출됨",
  video_approved: "영상 승인됨",
  video_rejected: "영상 반려",
  deploy_submitted: "배포 승인요청",
  deploy_approved: "배포 승인됨",
  deploy_rejected: "배포 반려",
  completed: "완료",
  cancelled: "참여 취소",
};

function participationStatusColor(status: string) {
  if (["video_approved", "deploy_approved", "completed"].includes(status))
    return "bg-green-100 text-green-700";
  if (["video_rejected", "deploy_rejected"].includes(status))
    return "bg-red-100 text-red-700";
  if (["video_submitted", "deploy_submitted"].includes(status))
    return "bg-accent-100 text-accent-700";
  if (status === "applied")
    return "bg-blue-100 text-blue-700";
  if (status === "accepted")
    return "bg-emerald-100 text-emerald-700";
  return "bg-gray-100 text-gray-600";
}

// ─── 참여자 행 ──────────────────────────────────────────────────────────────

function ParticipantRow({
  participation: p,
  creatorName,
  directMessages,
  campaignId,
  adminId,
  adminName,
  onUpdate,
}: {
  participation: CampaignParticipation;
  creatorName: string;
  directMessages: CampaignDirectMessage[];
  campaignId: string;
  adminId: string;
  adminName: string;
  onUpdate: (updated: CampaignParticipation) => void;
}) {
  const [chatOpen, setChatOpen] = useState(false);
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [workOpen, setWorkOpen] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectOpen, setRejectOpen] = useState(false);
  function dismissReview() {
    setRejectOpen(false);
    setRejectReason("");
  }
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);
  const [read, setRead] = useState(false);
  const unread = read ? 0 : directMessages.filter((m) => !m.read && m.from_role === "creator").length;

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2500);
  };

  async function review(action: "approve" | "reject", reason?: string) {
    startTransition(async () => {
      const res = await fetch(`/api/participations/${p.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision: action, reason, expected_status: p.status }),
      }).catch(() => null);
      if (res?.ok) {
        const updated = await res.json();
        onUpdate(updated);
        refreshAlerts();
        showToast(action === "approve" ? "승인했습니다" : "반려했습니다");
      } else {
        const data = await res?.json().catch(() => null);
        showToast(data?.error ?? "검수하지 못했습니다.");
      }
    });
  }

  const hasWork =
    p.video_url ||
    p.video_file_data ||
    p.deploy_link;

  return (
    <div className="rounded-xl border border-gray-100 bg-white p-3">
      {toast && (
        <div className="fixed top-4 left-1/2 z-[200] -translate-x-1/2 rounded-xl bg-gray-900 px-4 py-2 text-sm font-semibold text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* 참여자 헤더 */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <div className="h-7 w-7 shrink-0 rounded-full bg-gradient-to-br from-rose-500 to-accent-600 flex items-center justify-center text-xs font-bold text-white">
            {creatorName.slice(0, 1)}
          </div>
          <span className="font-semibold text-sm text-gray-800 truncate">{creatorName}</span>
          <span className={["inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold", participationStatusColor(p.status)].join(" ")}>
            {PARTICIPATION_STATUS_LABELS[p.status] ?? p.status}
          </span>
          {p.participation_type && (
            <span className={[
              "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold",
              p.participation_type === "deploy" ? "bg-blue-100 text-blue-700" : "bg-purple-100 text-purple-700",
            ].join(" ")}>
              {p.participation_type === "deploy" ? "배포" : "영상제작"}
            </span>
          )}
        </div>

        {/* 액션 버튼 */}
        <div className="flex flex-wrap items-center gap-2 [&>button]:min-h-10 [&>button]:rounded-full">
          {/* 작업물 버튼 */}
          {hasWork && (
            <button
              aria-expanded={workOpen}
              onClick={() => setWorkOpen(!workOpen)}
              className={[
                "flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
                workOpen
                  ? "border-accent-400 bg-accent-50 text-accent-700"
                  : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
              ].join(" ")}
            >
              <IconEye size={12} /> 작업물
            </button>
          )}

          {/* 선발 승인/반려 (신청 단계) */}
          {p.status === "applied" && (
            <>
              <button
                onClick={() => review("approve")}
                disabled={isPending}
                className="brand-primary flex items-center gap-1 px-3 py-1 text-[13px] disabled:opacity-50"
              >
                <IconCheck size={11} /> 선발 승인
              </button>
              <button
                onClick={() => setRejectOpen(true)}
                disabled={isPending}
                className="flex items-center gap-1 rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <IconX size={11} /> 선발 반려
              </button>
            </>
          )}

          {/* 영상 승인/반려 */}
          {p.status === "video_submitted" && (
            <>
              <button
                onClick={() => review("approve")}
                disabled={isPending}
                className="brand-primary flex items-center gap-1 px-3 py-1 text-[13px] disabled:opacity-50"
              >
                <IconCheck size={11} /> 영상 승인
              </button>
              <button
                onClick={() => setRejectOpen(true)}
                disabled={isPending}
                className="flex items-center gap-1 rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <IconX size={11} /> 반려
              </button>
            </>
          )}

          {p.status === "video_approved" && (
            <button onClick={() => review("approve")} disabled={isPending}
              className="rounded-lg bg-accent-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              제작비 정산
            </button>
          )}

          {/* 배포 승인/반려 */}
          {p.status === "deploy_submitted" && (
            <>
              <button
                onClick={() => review("approve")}
                disabled={isPending}
                className="flex items-center gap-1 rounded-lg bg-green-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50"
              >
                <IconCheck size={11} /> 배포 승인 (완료)
              </button>
              <button
                onClick={() => setRejectOpen(true)}
                disabled={isPending}
                className="flex items-center gap-1 rounded-lg border border-red-300 px-2.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                <IconX size={11} /> 반려
              </button>
            </>
          )}

          {/* DM 버튼 */}
          <button
            aria-expanded={chatOpen}
            onClick={() => setChatOpen(!chatOpen)}
            className={[
              "relative flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors",
              chatOpen
                ? "border-accent-400 bg-accent-50 text-accent-700"
                : "border-gray-300 bg-white text-gray-700 hover:bg-gray-50",
            ].join(" ")}
          >
            <IconMessageSquare size={12} /> DM
            {unread > 0 && (
              <span className="absolute -top-1.5 -right-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[9px] font-bold text-white">
                {unread}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* 작업물 패널 */}
      {workOpen && hasWork && (
        <div className="mt-3 rounded-xl border border-accent-100 bg-accent-50 p-3 space-y-2">
          <div className="text-xs font-semibold text-accent-800 mb-1">제출된 작업물</div>

          {/* 영상 URL */}
          {p.video_url && (
            <div className="flex items-center gap-2">
              <IconVideo size={13} className="shrink-0 text-accent-600" />
              <span className="text-xs text-gray-600 shrink-0">영상 링크:</span>
              <a
                href={p.video_url}
                target="_blank"
                rel="noreferrer"
                className="flex-1 truncate text-xs font-medium text-accent-600 underline hover:text-accent-800"
              >
                {p.video_url}
              </a>
            </div>
          )}

          {/* 영상 원본 파일 다운로드 */}
          {p.video_file_data && (
            <div className="flex items-center gap-2">
              <IconDownload size={13} className="shrink-0 text-accent-600" />
              <span className="text-xs text-gray-600 shrink-0">원본 파일:</span>
              <a
                href={p.video_file_data}
                download={p.video_file_name ?? "video"}
                className="flex items-center gap-1 rounded-lg border border-accent-300 bg-white px-2.5 py-1 text-xs font-semibold text-accent-700 hover:bg-accent-100"
              >
                <IconDownload size={11} /> {p.video_file_name ?? "다운로드"}
              </a>
            </div>
          )}

          {/* 배포 링크 */}
          {p.deploy_link && (
            <div className="flex items-center gap-2">
              <IconLink size={13} className="shrink-0 text-green-600" />
              <span className="text-xs text-gray-600 shrink-0">배포 링크:</span>
              <a
                href={p.deploy_link}
                target="_blank"
                rel="noreferrer"
                className="flex-1 truncate text-xs font-medium text-green-700 underline hover:text-green-900"
              >
                {p.deploy_link}
              </a>
            </div>
          )}

          {p.video_note && (
            <p className="text-xs text-gray-500 italic">메모: {p.video_note}</p>
          )}
          {p.deploy_note && (
            <p className="text-xs text-gray-500 italic">배포 메모: {p.deploy_note}</p>
          )}
        </div>
      )}

      {/* 반려 사유 */}
      {p.rejection_reason && (
        <div className="mt-2 rounded-xl border border-red-200 bg-red-50 p-2.5">
          <p className="text-xs font-semibold text-red-700">반려 사유: <span className="font-normal">{p.rejection_reason}</span></p>
          <button
            onClick={() => setCommentsOpen(!commentsOpen)}
            className="mt-1.5 text-xs font-semibold text-accent-600 hover:underline"
          >
            {commentsOpen ? "댓글 닫기 ▲" : "댓글로 소통하기 ▼"}
          </button>
          {commentsOpen && (
            <div className="mt-2">
              <ParticipationCommentThread
                participationId={p.id}
                currentUserId={adminId}
                currentUserName={adminName}
                currentUserRole="admin"
              />
            </div>
          )}
        </div>
      )}

      {p.status === "completed" && (
        <p className="mt-1.5 text-xs font-semibold text-green-600">✓ 완료 — 크리에이터 수익 지급됨</p>
      )}

      {/* 반려 모달 */}
      {rejectOpen && (
        <Dialog className="sm:max-w-md" label="반려 사유 입력" onClose={dismissReview}>
          <p className="text-sm text-gray-500 mb-3">크리에이터에게 전달될 사유를 입력하세요.</p>
          <textarea
            value={rejectReason}
            aria-label="반려 사유"
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="예: 영상 품질이 기준 미달입니다. 다시 제출해주세요."
            className="w-full rounded-xl border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-400 min-h-[90px] resize-none"
          />
          <div className="mt-4 flex gap-2">
            <button
              onClick={dismissReview}
              className="min-h-11 flex-1 rounded-full border border-gray-300 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
            >취소</button>
            <button
              onClick={() => { review("reject", rejectReason); dismissReview(); }}
              disabled={isPending || !rejectReason.trim()}
              className="min-h-11 flex-1 rounded-full bg-red-500 py-2 text-sm font-semibold text-white hover:bg-red-600 disabled:opacity-50"
            >반려하기</button>
          </div>
        </Dialog>
      )}

      {/* DM 패널 */}
      {chatOpen && (
        <div className="mt-3 border-t border-accent-100 pt-3">
          <p className="text-xs font-semibold text-accent-800 mb-2">{creatorName}님과의 DM</p>
          <DirectMessageThread
            participationId={p.id}
            campaignId={campaignId}
            creatorId={p.creator_id}
            currentUserId={adminId}
            currentUserName={adminName}
            currentUserRole="admin"
            initialMessages={directMessages}
            onRead={() => setRead(true)}
          />
        </div>
      )}
    </div>
  );
}

// ─── 캠페인 카드 ─────────────────────────────────────────────────────────────

function CampaignCard({
  row,
  adminId,
  adminName,
}: {
  row: ManagedCampaignRow;
  adminId: string;
  adminName: string;
}) {
  const { campaign: c } = row;
  const pending = ({ participation: p, directMessages }: ManagedCampaignRow["participations"][number]) =>
    ["applied", "video_submitted", "deploy_submitted", "video_approved"].includes(p.status) || directMessages.some((m) => !m.read && m.from_role === "creator");
  // 처리할 참여자나 새 메시지가 있는 캠페인은 바로 펼쳐 보여 준다.
  const [expanded, setExpanded] = useState(() => row.participations.some(pending));
  const [participations, setParticipations] = useState(row.participations);

  const videoProducers = participations.filter(
    (r) => r.participation.participation_type === "video_production"
  );
  const deployers = participations.filter(
    (r) =>
      r.participation.participation_type === "deploy" ||
      r.participation.participation_type == null
  );

  const totalParticipants = participations.length;
  const pendingCount = participations.filter((r) =>
    ["applied", "video_submitted", "deploy_submitted", "video_approved"].includes(r.participation.status)
  ).length;

  function handleUpdate(updated: CampaignParticipation) {
    setParticipations((prev) =>
      prev.map((r) =>
        r.participation.id === updated.id ? { ...r, participation: updated } : r
      )
    );
  }

  const isActive = ACTIVE_STATUSES.has(c.status);

  return (
    <div className={[
      "rounded-2xl border bg-white shadow-sm transition-shadow hover:shadow-md",
      pendingCount > 0 ? "border-accent-300" : "border-gray-200",
    ].join(" ")}>
      {/* 카드 헤더 */}
      <div className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1.5">
              <span className={["inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold", CAMPAIGN_STATUS_COLOR[c.status] ?? "bg-gray-100 text-gray-600"].join(" ")}>
                {CAMPAIGN_STATUS_LABELS[c.status] ?? c.status}
              </span>
              {pendingCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  <IconClock size={11} /> 검토 대기 {pendingCount}건
                </span>
              )}
            </div>
            <a
              href={`/admin/campaigns/${c.id}`}
              className="font-bold text-gray-900 hover:text-accent-700 hover:underline"
              onClick={(e) => e.stopPropagation()}
            >
              {c.title}
            </a>
            <p className="mt-0.5 text-xs text-gray-500">
              {[CAMPAIGN_TYPE_LABELS[c.campaign_type],
                c.platforms.map((p) => PLATFORM_LABELS[p]).join(", "),
                c.distribution_count ? `배포 ${c.distribution_count}건` : "",
                c.video_production_count ? `영상제작 ${c.video_production_count}건` : ""].filter(Boolean).join(" · ")}
            </p>
            {c.brand_name && (
              <p className="mt-0.5 text-xs text-gray-500">브랜드: {c.brand_name}</p>
            )}
          </div>
          <div className="flex w-full flex-row-reverse items-center justify-between sm:block sm:w-auto sm:text-right">
            <div className="text-base font-bold text-gray-900">{formatKRW(c.total_cost)}</div>
            <div className="text-xs text-gray-500 mt-0.5">총 예산</div>
          </div>
        </div>

        {/* 참여 현황 요약 */}
        {isActive && (
          <button
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="mt-4 w-full flex items-center justify-between rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-100 transition-colors"
          >
            <span className="flex flex-wrap items-center gap-2">
              <IconBarChart size={14} className="text-gray-500" />
              참여자 현황
              <span className="rounded-full bg-gray-200 px-2 py-0.5 text-xs">{totalParticipants}명</span>
              {videoProducers.length > 0 && (
                <span className="rounded-full bg-purple-100 px-2 py-0.5 text-xs text-purple-700">영상제작 {videoProducers.length}</span>
              )}
              {deployers.length > 0 && (
                <span className="rounded-full bg-blue-100 px-2 py-0.5 text-xs text-blue-700">배포 {deployers.length}</span>
              )}
            </span>
            {expanded ? <IconChevronDown size={16} /> : <IconChevronRight size={16} />}
          </button>
        )}

        {/* 진행예정 캠페인 관리자 메모 */}
        {!isActive && c.admin_memo && (
          <div className="mt-3 rounded-xl border border-orange-200 bg-orange-50 px-3 py-2 text-xs text-orange-700">
            <span className="font-semibold">관리자 메모:</span> {c.admin_memo}
          </div>
        )}
      </div>

      {/* 참여자 목록 (확장 시) */}
      {expanded && isActive && (
        <div className="border-t border-gray-100 px-3 pb-3 pt-4 sm:px-5 sm:pb-5 space-y-4">
          {totalParticipants === 0 && (
            <p className="text-sm text-gray-500 italic text-center py-3">아직 참여 신청자가 없습니다.</p>
          )}

          {/* 영상제작 참여자 */}
          {videoProducers.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-bold text-purple-700">
                  <IconVideo size={11} /> 영상제작 참여자 {videoProducers.length}명
                </span>
              </div>
              <div className="space-y-2">
                {videoProducers.map(({ participation, creatorName, directMessages }) => (
                  <ParticipantRow
                    key={participation.id}
                    participation={participation}
                    creatorName={creatorName}
                    directMessages={directMessages}
                    campaignId={c.id}
                    adminId={adminId}
                    adminName={adminName}
                    onUpdate={handleUpdate}
                  />
                ))}
              </div>
            </div>
          )}

          {/* 배포 참여자 */}
          {deployers.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-bold text-blue-700">
                  <IconLink size={11} /> 배포 참여자 {deployers.length}명
                </span>
              </div>
              <div className="space-y-2">
                {deployers.map(({ participation, creatorName, directMessages }) => (
                  <ParticipantRow
                    key={participation.id}
                    participation={participation}
                    creatorName={creatorName}
                    directMessages={directMessages}
                    campaignId={c.id}
                    adminId={adminId}
                    adminName={adminName}
                    onUpdate={handleUpdate}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────

export function ManagedCampaignsUI({ rows, adminId, adminName }: Props) {
  const [tab, setTab] = useState<"pending" | "active">("active");

  const pendingRows = rows.filter((r) => PENDING_STATUSES.has(r.campaign.status));
  const activeRows = rows.filter((r) => ACTIVE_STATUSES.has(r.campaign.status));

  const displayRows = tab === "pending" ? pendingRows : activeRows;

  // 검토 대기 중인 캠페인 수 (뱃지용) — applied 포함
  const reviewNeeded = activeRows.reduce(
    (sum, r) =>
      sum +
      r.participations.filter((p) =>
        ["applied", "video_submitted", "deploy_submitted", "video_approved"].includes(p.participation.status)
      ).length,
    0
  );

  return (
    <div>
      {/* 탭 */}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:flex">
        {(["active", "pending"] as const).map((t) => {
          const label = t === "active" ? "진행 중" : "진행 예정";
          const count = t === "active" ? activeRows.length : pendingRows.length;
          const badge = t === "active" && reviewNeeded > 0 ? reviewNeeded : 0;
          return (
            <button
              key={t}
              aria-pressed={tab === t}
              onClick={() => setTab(t)}
              className={[
                "relative flex min-h-11 items-center justify-center gap-2 rounded-full border px-3 py-2 text-sm font-semibold transition sm:px-5",
                tab === t
                  ? "brand-primary border-transparent"
                  : "border-gray-200 bg-white text-gray-600 hover:text-accent-700",
              ].join(" ")}
            >
              {label}
              <span className={[
                "rounded-full px-2 py-0.5 text-xs font-bold",
                tab === t ? "bg-white/25" : "bg-gray-100 text-gray-600",
              ].join(" ")}>
                {count}
              </span>
              {badge > 0 && (
                <span className="absolute -top-1.5 right-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-700 px-1 text-xs font-bold text-white ring-2 ring-white">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* 탭 설명 */}
      <p className="mb-4 text-sm text-gray-500">
        {tab === "active"
          ? "게시한 광고에서 참여자를 선발하고 제출물과 정산을 확인하세요."
          : "광고 검수·게시에서 대기 중인 광고를 확인하세요."}
      </p>


      {/* 캠페인 목록 */}
      {displayRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-gray-200 py-14 text-center">
          <IconPlus size={28} className="mx-auto mb-2 text-gray-500" strokeWidth={1.5} />
          <p className="font-semibold text-gray-500">
            {tab === "active" ? "진행 중인 캠페인이 없습니다" : "진행 예정 캠페인이 없습니다"}
          </p>
          {tab === "active" && (
            <p className="mt-1 text-sm text-gray-500">광고를 등록하고 게시하면 여기에 표시됩니다.</p>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {displayRows.map((r) => (
            <CampaignCard
              key={r.campaign.id}
              row={r}
              adminId={adminId}
              adminName={adminName}
            />
          ))}
        </div>
      )}
    </div>
  );
}
