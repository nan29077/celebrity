"use client";

import { useState } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { approveShortsMarketAction, rejectShortsMarketAction } from "@/lib/actions/shorts-market-actions";
import { initialActionState, keepInput } from "@/components/form";
import type { ShortsMarketItem, ShortsMarketStatus } from "@/lib/schema";

// ── 아이콘 ──────────────────────────────────────────────────────────────────
function CheckIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}
function XIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}

const STATUS_LABELS: Record<ShortsMarketStatus, string> = {
  pending: "심사 중",
  approved: "승인됨",
  rejected: "거절됨",
};
const STATUS_COLORS: Record<ShortsMarketStatus, string> = {
  pending: "bg-yellow-50 text-yellow-700",
  approved: "bg-green-50 text-green-700",
  rejected: "bg-red-50 text-red-700",
};

function formatPrice(n: number) { return n.toLocaleString("ko-KR") + "원"; }

function RejectSubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex-1 rounded-xl bg-red-500 py-2.5 text-sm font-semibold text-white disabled:opacity-60 hover:bg-red-600"
    >
      {pending ? "처리 중..." : "거절하기"}
    </button>
  );
}

function ApproveSubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="flex items-center gap-1 rounded-lg bg-green-50 px-3 py-1.5 text-xs font-medium text-green-700 hover:bg-green-500/30 disabled:opacity-50"
    >
      <CheckIcon />{pending ? "처리 중..." : "승인"}
    </button>
  );
}

// ── 거절 모달 ───────────────────────────────────────────────────────────────
function RejectModal({
  item,
  onClose,
  onSuccess,
}: {
  item: ShortsMarketItem;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [state, action] = useActionState(rejectShortsMarketAction, initialActionState);

  if (state.ok) {
    onSuccess();
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
        <h2 className="text-lg font-bold text-gray-900">거절 사유 입력</h2>
        <p className="mt-1 text-sm text-gray-500 line-clamp-2">{item.title}</p>

        <form action={action} ref={keepInput} className="mt-4 flex flex-col gap-3">
          <input type="hidden" name="id" value={item.id} />
          <textarea
            name="reject_reason"
            placeholder="거절 사유를 입력하세요 (크리에이터에게 표시됩니다)"
            rows={3}
            required
            className="w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-red-400 focus:outline-none"
          />
          {state.message && !state.ok && (
            <p className="text-sm text-red-700">{state.message}</p>
          )}
          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-500 hover:text-accent-700"
            >
              취소
            </button>
            <RejectSubmitBtn />
          </div>
        </form>
      </div>
    </div>
  );
}

// ── 아이템 행 ───────────────────────────────────────────────────────────────
function ItemRow({ item }: { item: ShortsMarketItem }) {
  const [approveState, approveAction] = useActionState(
    approveShortsMarketAction,
    initialActionState
  );
  const [showReject, setShowReject] = useState(false);
  const [localStatus, setLocalStatus] = useState<ShortsMarketStatus>(item.status);

  if (approveState.ok && localStatus !== "approved") {
    setLocalStatus("approved");
  }

  return (
    <>
      <div className="flex gap-4 rounded-2xl border border-gray-200 bg-white p-4">
        <a href={item.youtube_url} target="_blank" rel="noopener noreferrer" className="shrink-0">
          <div className="relative h-20 w-32 overflow-hidden rounded-xl bg-black group">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={item.thumbnail_url} alt={item.title} className="h-full w-full object-cover" />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 opacity-0 transition group-hover:opacity-100">
              <EyeIcon />
            </div>
          </div>
        </a>

        <div className="flex flex-1 flex-col justify-between gap-2 min-w-0">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="line-clamp-1 text-sm font-semibold text-gray-900">{item.title}</p>
              <p className="mt-0.5 text-xs text-gray-500">{item.creator_name} · {item.category} · {formatPrice(item.price)}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[localStatus]}`}>
              {STATUS_LABELS[localStatus]}
            </span>
          </div>

          <p className="line-clamp-1 text-xs text-gray-500">{item.description}</p>
          <p className="text-xs">{item.original_file
            ? <a href={item.original_file} target="_blank" rel="noreferrer" className="font-semibold text-accent-700">원본 파일 확인하기</a>
            : <span className="text-gray-500">원본 파일 없음 (YouTube 주소 제공)</span>}</p>

          {item.reject_reason && localStatus === "rejected" && (
            <p className="rounded-lg bg-red-50 px-2 py-1 text-xs text-red-700">
              거절 사유: {item.reject_reason}
            </p>
          )}

          {localStatus === "pending" && (
            <div className="flex gap-2">
              <form action={approveAction}>
                <input type="hidden" name="id" value={item.id} />
                <ApproveSubmitBtn />
              </form>
              <button
                onClick={() => setShowReject(true)}
                className="flex items-center gap-1 rounded-lg bg-red-50 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-500/30"
              >
                <XIcon />거절
              </button>
            </div>
          )}
        </div>
      </div>

      {showReject && (
        <RejectModal
          item={item}
          onClose={() => setShowReject(false)}
          onSuccess={() => {
            setShowReject(false);
            setLocalStatus("rejected");
          }}
        />
      )}
    </>
  );
}

// ── 메인 클라이언트 컴포넌트 ────────────────────────────────────────────────
export function AdminShortsMarketClient({ items }: { items: ShortsMarketItem[] }) {
  const [filter, setFilter] = useState<ShortsMarketStatus | "all">("pending");

  const filtered = filter === "all" ? items : items.filter((i) => i.status === filter);
  const counts = {
    all: items.length,
    pending: items.filter((i) => i.status === "pending").length,
    approved: items.filter((i) => i.status === "approved").length,
    rejected: items.filter((i) => i.status === "rejected").length,
  };

  return (
    <div>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {(["pending", "approved", "rejected", "all"] as const).map((s) => (
          <button
            key={s}
            onClick={() => setFilter(s)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
              filter === s
                ? "bg-accent-600 text-white"
                : "border border-gray-200 text-gray-500 hover:text-accent-700"
            }`}
          >
            {s === "all" ? "전체" : STATUS_LABELS[s]}
            <span className="ml-1.5 text-xs opacity-70">({counts[s]})</span>
          </button>
        ))}
      </div>

      <div className="mt-4 flex flex-col gap-3">
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-500">
            해당 상태의 숏폼이 없습니다.
          </div>
        ) : (
          filtered.map((item) => (
            <ItemRow key={item.id} item={item} />
          ))
        )}
      </div>
    </div>
  );
}
