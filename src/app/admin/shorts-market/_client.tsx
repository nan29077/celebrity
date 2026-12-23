"use client";

import { MediaImage } from "@/components/media-image";
import { useActionState, useEffect, useState } from "react";
import { AdminFilters } from "../filters";
import { Dialog } from "@/components/ui/dialog";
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

function RejectSubmitBtn({ stop }: { stop: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="min-h-11 flex-1 rounded-full bg-red-500 py-2.5 text-sm font-semibold text-white disabled:opacity-60 hover:bg-red-600"
    >
      {pending ? "처리 중..." : stop ? "판매 중지하기" : "거절하기"}
    </button>
  );
}

function ApproveSubmitBtn() {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      disabled={pending}
      className="brand-primary flex min-h-11 w-full items-center justify-center gap-1 px-4 text-sm disabled:opacity-50"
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

  useEffect(() => {
    if (state.ok) onSuccess();
  }, [state.ok, onSuccess]);

  return (
    <Dialog className="sm:max-w-md" label={item.status === "approved" ? "판매 중지 사유 입력" : "거절 사유 입력"} onClose={onClose}>
      <p className="mt-1 text-sm text-gray-500 line-clamp-2">{item.title}</p>

      <form action={action} ref={keepInput} className="mt-4 flex flex-col gap-3">
        <input type="hidden" name="id" value={item.id} />
        <textarea
          name="reject_reason"
          aria-label="크리에이터에게 표시할 거절 사유"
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
            className="flex-1 rounded-full border border-gray-200 py-2.5 text-sm font-medium text-gray-500 hover:text-accent-700"
          >
            취소
          </button>
          <RejectSubmitBtn stop={item.status === "approved"} />
        </div>
      </form>
    </Dialog>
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

  // 승인 결과는 한 번만 반영해, 승인한 직후 판매를 중지해도 되돌아가지 않게 한다.
  useEffect(() => {
    if (approveState.ok) setLocalStatus("approved");
  }, [approveState]);
  useEffect(() => setLocalStatus(item.status), [item.status, item.updated_at]);

  return (
    <>
      <div className="grid grid-cols-[72px_1fr] items-start gap-3 rounded-2xl border border-gray-200 bg-white p-4 sm:grid-cols-[128px_1fr] sm:gap-4">
        <a href={item.preview_url || item.youtube_url} target="_blank" rel="noopener noreferrer" className="shrink-0">
          <div className={`relative w-full overflow-hidden rounded-xl bg-black group ${item.preview_url ? "aspect-[9/16]" : "aspect-[3/4] sm:aspect-video"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <MediaImage src={item.thumbnail_url} alt={item.title} className="h-full w-full object-cover" />
            <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-white opacity-0 transition group-hover:opacity-100">
              <EyeIcon />
            </div>
          </div>
        </a>

        <div className="flex flex-1 flex-col justify-between gap-2 min-w-0">
          <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between">
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm font-semibold text-gray-900">{item.title}</p>
              <p className="mt-0.5 text-xs text-gray-500">{item.creator_name} · {item.category} · {formatPrice(item.price)}</p>
            </div>
            <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[localStatus]}`}>
              {localStatus === "approved" && item.paused ? "판매 멈춤" : STATUS_LABELS[localStatus]}
            </span>
          </div>

          <p className="line-clamp-2 text-sm text-gray-500">{item.description}</p>
          <p className="text-xs">{item.original_file
            ? <a href={item.original_file} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center font-semibold text-accent-700">원본 파일 확인하기</a>
            : <span className="text-gray-500">원본 파일 없음 (올린 뒤 승인 가능)</span>}</p>

          {item.reject_reason && localStatus === "rejected" && (
            <p className="rounded-lg bg-red-50 px-2 py-1 text-xs text-red-700">
              거절 사유: {item.reject_reason}
            </p>
          )}

        </div>
        {approveState.message && !approveState.ok && <p role="alert" className="col-span-2 text-sm text-red-700">{approveState.message}</p>}
        {localStatus === "approved" && (
          <div className="col-span-2 sm:col-start-2 sm:col-span-1">
            <button onClick={() => setShowReject(true)} className="min-h-11 rounded-full border border-red-200 px-4 text-sm font-semibold text-red-700 hover:bg-red-50">판매 중지</button>
          </div>
        )}
        {localStatus === "pending" && (
          <div className="col-span-2 grid grid-cols-2 gap-2 sm:col-start-2 sm:col-span-1 sm:flex">
            <form action={approveAction}>
              <input type="hidden" name="id" value={item.id} />
              <ApproveSubmitBtn />
            </form>
            <button
              onClick={() => setShowReject(true)}
              className="flex min-h-11 items-center justify-center gap-1 rounded-full bg-red-50 px-4 text-sm font-semibold text-red-700 hover:bg-red-100"
            >
              <XIcon />거절
            </button>
          </div>
        )}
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
      <AdminFilters label="숏폼 심사 상태" options={(["pending", "approved", "rejected", "all"] as const).map(s => ({
        label: s === "all" ? "전체" : STATUS_LABELS[s],
        active: filter === s, count: counts[s], onSelect: () => setFilter(s),
      }))} />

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
