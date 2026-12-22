"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { purchaseShortsMarketAction } from "@/lib/actions/shorts-market-actions";
import type { ShortsMarketItem } from "@/lib/schema";

// ── 아이콘 ──────────────────────────────────────────────────────────────────
function ArrowLeftIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M19 12H5M5 12l7-7M5 12l7 7"/>
    </svg>
  );
}
function TagIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M12 2H6a2 2 0 0 0-2 2v6l8 8 8-8-6-8Z"/>
      <circle cx="6.5" cy="6.5" r="1.5"/>
    </svg>
  );
}
function EyeIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
}
function DownloadIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
      <polyline points="7 10 12 15 17 10"/>
      <line x1="12" y1="15" x2="12" y2="3"/>
    </svg>
  );
}
function CheckCircleIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-green-400">
      <circle cx="12" cy="12" r="10"/>
      <polyline points="9 12 11 14 15 10"/>
    </svg>
  );
}
function XIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18"/>
      <line x1="6" y1="6" x2="18" y2="18"/>
    </svg>
  );
}

function formatPrice(n: number) { return n.toLocaleString("ko-KR") + "원"; }
function formatViews(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + "K";
  return String(n);
}

// ── 구매 모달 ────────────────────────────────────────────────────────────────
function PurchaseModal({ item, onClose }: { item: ShortsMarketItem; onClose: () => void }) {
  const [purchased, setPurchased] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handlePurchase() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", item.id);
      const result = await purchaseShortsMarketAction({ ok: false, message: "" }, fd);
      if (result.ok) {
        setPurchased(true);
      } else {
        setError(result.message ?? "구매에 실패했습니다.");
      }
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-white/10 bg-[#1a1a2e] p-6 shadow-2xl">
        <button onClick={onClose} className="absolute right-4 top-4 text-gray-400 hover:text-white">
          <XIcon />
        </button>

        {purchased ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <CheckCircleIcon />
            <h2 className="text-xl font-bold text-white">구매 완료!</h2>
            <p className="text-sm text-gray-400">
              결제가 완료되었습니다. 아래 버튼으로 영상을 다운로드하세요.
            </p>
            <a
              href={item.youtube_url}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-2 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-purple to-brand-pink px-6 py-3 font-semibold text-white"
            >
              <DownloadIcon />
              영상 다운로드
            </a>
          </div>
        ) : (
          <>
            <h2 className="text-lg font-bold text-white">구매하기</h2>
            <div className="mt-4 rounded-xl border border-white/10 bg-white/5 p-4">
              <p className="text-sm font-semibold text-white">{item.title}</p>
              <p className="mt-1 text-xs text-gray-400">{item.description}</p>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-gray-400">결제 금액</span>
              <span className="text-2xl font-extrabold text-brand-yellow">
                {formatPrice(item.price)}
              </span>
            </div>
            {error && <p className="mt-2 text-sm text-red-400">{error}</p>}
            <div className="mt-6 flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 rounded-xl border border-white/20 py-2.5 text-sm font-medium text-gray-400 hover:text-white"
              >
                취소
              </button>
              <button
                onClick={handlePurchase}
                disabled={pending}
                className="flex-1 rounded-xl bg-gradient-to-r from-brand-purple to-brand-pink py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {pending ? "처리 중..." : "결제하기"}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── 메인 클라이언트 컴포넌트 ────────────────────────────────────────────────
export function ShortsDetailClient({ item }: { item: ShortsMarketItem }) {
  const [showModal, setShowModal] = useState(false);

  return (
    <div className="min-h-screen bg-[#14121a] pb-20">
      {/* 상단 네비 */}
      <div className="border-b border-white/10 px-4 py-4">
        <Link
          href="/shorts-market"
          className="inline-flex items-center gap-2 text-sm text-gray-400 hover:text-white"
        >
          <ArrowLeftIcon />
          숏폼마켓으로 돌아가기
        </Link>
      </div>

      <div className="mx-auto max-w-4xl px-4 py-8">
        <div className="grid gap-8 lg:grid-cols-2">
          {/* 영상 임베드 */}
          <div className="overflow-hidden rounded-2xl bg-black">
            <div className="relative" style={{ paddingBottom: "56.25%" }}>
              <iframe
                src={item.embed_url}
                title={item.title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                className="absolute inset-0 h-full w-full"
              />
            </div>
          </div>

          {/* 정보 패널 */}
          <div className="flex flex-col gap-4">
            <span className="inline-block w-fit rounded-full bg-brand-purple/20 px-3 py-1 text-xs font-medium text-brand-purple">
              {item.category}
            </span>

            <h1 className="text-2xl font-bold leading-snug text-white">{item.title}</h1>
            <p className="text-sm text-gray-400">{item.description}</p>

            <div className="flex items-center gap-2 text-sm text-gray-400">
              <EyeIcon />
              <span>{formatViews(item.views)} 조회</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {item.tags.map((tag) => (
                <span key={tag} className="flex items-center gap-1 rounded-full bg-brand-purple/10 px-2.5 py-1 text-xs text-brand-purple">
                  <TagIcon />{tag}
                </span>
              ))}
            </div>

            <hr className="border-white/10" />

            {item.detail_description && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-300">
                {item.detail_description}
              </p>
            )}

            <div className="flex items-center gap-2 text-sm text-gray-400">
              <span>판매자:</span>
              <span className="font-medium text-white">{item.creator_name}</span>
            </div>

            <div className="mt-auto rounded-2xl border border-white/10 bg-white/5 p-5">
              <div className="flex items-center justify-between">
                <span className="text-sm text-gray-400">판매가</span>
                <span className="text-3xl font-extrabold text-brand-yellow">
                  {formatPrice(item.price)}
                </span>
              </div>
              <button
                onClick={() => setShowModal(true)}
                className="mt-4 w-full rounded-xl bg-gradient-to-r from-brand-purple to-brand-pink py-3 font-semibold text-white transition hover:opacity-90"
              >
                구매하기
              </button>
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <PurchaseModal item={item} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
