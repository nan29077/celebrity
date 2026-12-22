"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { purchaseShortsMarketAction } from "@/lib/actions/shorts-market-actions";
import { toggleWishlistAction } from "@/lib/actions/buyer-actions";
import { OpenVideoButton } from "@/components/open-video-button";
import { Heart } from "lucide-react";
import type { Role, ShortsMarketItem } from "@/lib/schema";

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
function CheckCircleIcon() {
  return (
    <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-green-700">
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
function PurchaseModal({ item, hasFile, role, purchaseId, onClose }: { item: ShortsMarketItem; hasFile: boolean; role: Role | null; purchaseId: string | null; onClose: () => void }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handlePurchase() {
    startTransition(async () => {
      const fd = new FormData();
      fd.set("id", item.id);
      const result = await purchaseShortsMarketAction({ ok: false, message: "" }, fd);
      setError(result.ok ? null : result.message ?? "구매에 실패했습니다.");
    });
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl">
        <button aria-label="닫기" onClick={onClose} className="absolute right-4 top-4 text-gray-600 hover:text-accent-700">
          <XIcon />
        </button>

        {purchaseId ? (
          <div className="flex flex-col items-center gap-4 py-4 text-center">
            <CheckCircleIcon />
            <h2 className="text-xl font-bold text-gray-900">구매 완료!</h2>
            <p className="break-keep text-sm text-gray-500">
              {hasFile ? "아래 버튼으로 원본 파일을 받으세요." : "아래 버튼으로 원본 영상을 여세요."} 구매한 영상은 내 계정에도 보관됩니다.
            </p>
            <OpenVideoButton id={purchaseId} available file={hasFile} className="mt-2 px-6 py-3" />
            {role === "buyer" && <Link href="/buyer/purchases" className="text-sm font-semibold text-accent-700">구매 내역 보기</Link>}
          </div>
        ) : (
          <>
            <h2 className="text-lg font-bold text-gray-900">구매하기</h2>
            <div className="mt-4 rounded-xl border border-gray-200 bg-white p-4">
              <p className="text-sm font-semibold text-gray-900">{item.title}</p>
              <p className="mt-1 text-xs text-gray-500">{item.description}</p>
              <p className="mt-2 text-xs font-semibold text-gray-700">{hasFile ? "구매하면 원본 영상 파일을 내려받을 수 있습니다." : "구매하면 원본 YouTube 영상 주소를 열 수 있습니다."}</p>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <span className="text-sm text-gray-500">결제 금액</span>
              <span className="text-2xl font-extrabold text-accent-700">
                {formatPrice(item.price)}
              </span>
            </div>
            {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
            {error && role === "buyer" && <Link href="/buyer/points" className="mt-1 inline-block text-sm font-semibold text-accent-700">포인트 충전하기</Link>}
            <div className="mt-6 flex gap-3">
              <button
                onClick={onClose}
                className="flex-1 rounded-xl border border-gray-200 py-2.5 text-sm font-medium text-gray-600 hover:text-accent-700"
              >
                취소
              </button>
              <button
                onClick={handlePurchase}
                disabled={pending}
                className="flex-1 rounded-xl bg-gradient-to-r from-rose-500 to-accent-600 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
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
export function ShortsDetailClient({ item, hasFile, own, role, purchaseId, wished }: {
  item: ShortsMarketItem;
  hasFile: boolean;
  own: boolean;
  role: Role | null;
  purchaseId: string | null;
  wished: boolean;
}) {
  const [showModal, setShowModal] = useState(false);

  // 조회수는 한 탭에서 영상마다 한 번만 센다. 판매자 본인은 세지 않는다.
  useEffect(() => {
    const key = `viewed:${item.id}`;
    if (own || sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, "1");
    void fetch(`/api/shorts-market/${item.id}/view`, { method: "POST" }).catch(() => undefined);
  }, [item.id, own]);

  return (
    <div className="min-h-screen bg-[#f9f8fb] pb-20">
      {/* 상단 네비 */}
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-white px-4 py-4 sm:px-8">
        <Link href="/" className="text-lg sm:text-2xl"><Brand /></Link>
        <Link
          href="/shorts-market"
          className="inline-flex items-center gap-2 text-sm text-gray-600 hover:text-accent-700"
        >
          <ArrowLeftIcon />
          숏폼 마켓
        </Link>
      </header>

      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="grid items-start gap-6 lg:grid-cols-2">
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
          <div className="flex min-w-0 flex-col gap-4 rounded-3xl border border-gray-100 bg-white p-5 sm:p-7">
            <span className="inline-block w-fit rounded-full bg-accent-600/20 px-3 py-1 text-xs font-medium text-accent-600">
              {item.category}
            </span>

            <h1 className="text-2xl font-bold leading-snug text-gray-900">{item.title}</h1>
            <p className="text-sm text-gray-500">{item.description}</p>

            <div className="flex items-center gap-2 text-sm text-gray-500">
              <EyeIcon />
              <span>{formatViews(item.views)} 조회</span>
            </div>

            <div className="flex flex-wrap gap-2">
              {item.tags.map((tag) => (
                <span key={tag} className="flex items-center gap-1 rounded-full bg-accent-600/10 px-2.5 py-1 text-xs text-accent-600">
                  <TagIcon />{tag}
                </span>
              ))}
            </div>

            <hr className="border-gray-200" />

            {item.detail_description && (
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-500">
                {item.detail_description}
              </p>
            )}

            <div className="flex items-center gap-2 text-sm text-gray-500">
              <span>판매자:</span>
              <span className="font-medium text-gray-900">{item.creator_name}</span>
            </div>

            <div className="mt-auto rounded-2xl bg-accent-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-sm text-gray-500">판매가</span>
                <span className="text-3xl font-extrabold text-accent-700">
                  {formatPrice(item.price)}
                </span>
              </div>
              {purchaseId ? (
                <OpenVideoButton id={purchaseId} available file={hasFile} className="mt-4 w-full py-3" />
              ) : role ? (
                <button
                  onClick={() => setShowModal(true)}
                  className="mt-4 w-full rounded-xl bg-gradient-to-r from-rose-500 to-accent-600 py-3 font-semibold text-white transition hover:opacity-90"
                >
                  구매하기
                </button>
              ) : (
                <Link href="/login" className="mt-4 block w-full rounded-xl bg-gradient-to-r from-rose-500 to-accent-600 py-3 text-center font-semibold text-white">
                  로그인하고 구매하기
                </Link>
              )}
              {role === "buyer" && (
                <form action={toggleWishlistAction} className="mt-2">
                  <input type="hidden" name="id" value={item.id} />
                  <button aria-pressed={wished} className="flex w-full items-center justify-center gap-2 rounded-xl border border-accent-200 bg-white py-3 text-sm font-semibold text-accent-700">
                    <Heart size={16} fill={wished ? "currentColor" : "none"} />{wished ? "찜 해제" : "찜하기"}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      {showModal && (
        <PurchaseModal item={item} hasFile={hasFile} role={role} purchaseId={purchaseId} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
