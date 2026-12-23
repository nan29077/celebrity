"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Dialog } from "@/components/ui/dialog";
import { purchaseShortsMarketAction } from "@/lib/actions/shorts-market-actions";
import { toggleWishlistAction } from "@/lib/actions/buyer-actions";
import { OpenVideoButton } from "@/components/open-video-button";
import { ArrowLeft, CircleCheck, Eye, Heart, ShoppingBag } from "lucide-react";
import type { Role, ShortsMarketItem } from "@/lib/schema";

function formatPrice(n: number) { return n.toLocaleString("ko-KR") + "원"; }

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
    <Dialog className="sm:max-w-md" label={purchaseId ? "구매 완료" : "구매하기"} onClose={onClose}>
      {purchaseId ? (
        <div className="flex flex-col items-center gap-4 py-3 text-center">
          <CircleCheck size={48} className="text-accent-600" />
          <p className="break-keep text-sm text-gray-600" role="status">
            {hasFile ? "아래 버튼으로 원본 파일을 받으세요." : "아래 버튼으로 원본 영상을 여세요."} 구매한 영상은 내 계정에도 보관됩니다.
          </p>
          <OpenVideoButton id={purchaseId} available file={hasFile} className="brand-primary" />
          {role === "buyer" && <Link href="/buyer/purchases" className="py-2 text-sm font-semibold text-accent-700">구매 내역 보기</Link>}
        </div>
      ) : (
        <>
          <div className="rounded-2xl bg-gray-50 p-4">
            <p className="font-bold">{item.title}</p>
            <p className="mt-1 text-sm text-gray-600">{item.description}</p>
            <p className="mt-2 text-sm font-semibold">{hasFile ? "구매하면 원본 영상 파일을 내려받을 수 있습니다." : "구매하면 원본 YouTube 영상 주소를 열 수 있습니다."}</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-between">
            <span className="text-sm text-gray-600">결제 금액</span>
            <strong className="text-2xl font-extrabold text-accent-700">{formatPrice(item.price)}</strong>
          </div>
          {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
          {error && role === "buyer" && <Link href="/buyer/points" className="inline-block py-2 text-sm font-semibold text-accent-700">포인트 충전하기</Link>}
          <div className="mt-5 flex gap-2">
            <button onClick={onClose} className="flex-1 rounded-full border border-gray-200 font-medium text-gray-600">취소</button>
            <button onClick={handlePurchase} disabled={pending} className="brand-primary flex-1 disabled:opacity-60">
              {pending ? "처리 중..." : "결제하기"}
            </button>
          </div>
        </>
      )}
    </Dialog>
  );
}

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
    if (own) return;
    try {
      const key = `viewed:${item.id}`;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      // 저장소가 차단된 환경에서도 영상 상세를 볼 수 있게 한다.
      return;
    }
    void fetch(`/api/shorts-market/${item.id}/view`, { method: "POST" }).catch(() => undefined);
  }, [item.id, own]);

  return (
    <main className={item.preview_url ? "market-wrap market-detail market-preview" : "market-wrap market-detail"}>
      <Link href="/shorts-market" className="my-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gray-600 hover:text-accent-700 md:my-4">
        <ArrowLeft size={18} />숏폼 마켓
      </Link>
      <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
        {item.preview_url ? (
          <video
            src={item.preview_url}
            poster={item.thumbnail_url}
            aria-label={`${item.title} 미리보기`}
            controls
            controlsList="nodownload"
            playsInline
            preload="metadata"
            className="mx-auto aspect-[9/16] w-full rounded-2xl bg-black object-contain md:sticky md:top-6"
          />
        ) : (
          <iframe
            src={item.embed_url}
            title={item.title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="aspect-video w-full rounded-2xl bg-black md:sticky md:top-6 md:aspect-[4/5] md:max-h-[80dvh]"
          />
        )}
        <article className="market-card gap-4 p-5 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="rounded-full bg-accent-50 px-3 py-1 font-bold text-accent-700">{item.category}</span>
            <span className="flex items-center gap-1 text-gray-500"><Eye size={16} />조회 {item.views.toLocaleString("ko-KR")}회</span>
          </div>
          <h1 className="text-xl font-extrabold leading-snug sm:text-3xl">{item.title}</h1>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium text-gray-600">판매자　<b>{item.creator_name}</b></p>
            {role === "buyer" && (
              <form action={toggleWishlistAction}>
                <input type="hidden" name="id" value={item.id} />
                <button aria-pressed={wished} className="flex min-h-11 items-center gap-2 rounded-full border border-accent-200 px-4 text-sm font-semibold text-accent-700">
                  <Heart size={16} fill={wished ? "currentColor" : "none"} />{wished ? "찜 해제" : "찜하기"}
                </button>
              </form>
            )}
          </div>
          <p className="break-keep leading-relaxed text-gray-700">{item.description}</p>
          {item.media_note && <p className="break-keep text-sm text-gray-500">{item.media_note}</p>}
          {item.tags.length > 0 && (
            <nav aria-label="관련 태그" className="market-filters market-tags">
              {[...new Set(item.tags)].map(tag => (
                <Link key={tag} href={`/shorts-market?tag=${encodeURIComponent(tag)}#videos`}>{tag}</Link>
              ))}
            </nav>
          )}
          {item.detail_description && (
            <p className="whitespace-pre-wrap border-t border-gray-200 pt-4 text-sm leading-relaxed text-gray-600">{item.detail_description}</p>
          )}
          <div className="market-buy">
            <div><span className="text-sm text-gray-600">판매가</span><strong>{formatPrice(item.price)}</strong></div>
            {purchaseId ? (
              <OpenVideoButton id={purchaseId} available file={hasFile} className="brand-primary" />
            ) : own ? (
              <Link href="/creator/shorts-market" className="brand-primary">판매 관리</Link>
            ) : role ? (
              <button type="button" aria-haspopup="dialog" onClick={() => setShowModal(true)} className="brand-primary">
                <ShoppingBag size={17} />구매하기
              </button>
            ) : (
              <Link href="/login" className="brand-primary">로그인하고 구매하기</Link>
            )}
          </div>
        </article>
      </div>
      {showModal && <PurchaseModal item={item} hasFile={hasFile} role={role} purchaseId={purchaseId} onClose={() => setShowModal(false)} />}
    </main>
  );
}
