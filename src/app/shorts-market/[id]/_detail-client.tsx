"use client";

import { useEffect } from "react";
import Link from "next/link";
import { PurchaseButton } from "@/components/shorts-market/purchase-dialog";
import type { MarketBalance } from "@/lib/market-checkout";
import { toggleWishlistAction } from "@/lib/actions/buyer-actions";
import { ArrowLeft, Eye, Heart } from "lucide-react";
import type { Role, ShortsMarketItem } from "@/lib/schema";

function formatPrice(n: number) { return n.toLocaleString("ko-KR") + "원"; }

export function ShortsDetailClient({ item, hasFile, own, role, purchaseId, wished, balance }: {
  item: ShortsMarketItem;
  hasFile: boolean;
  own: boolean;
  role: Role | null;
  purchaseId: string | null;
  wished: boolean;
  balance: MarketBalance | null;
}) {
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
            <PurchaseButton
              item={{ kind: "shorts", id: item.id, title: item.title, description: item.description, price: item.price, file: hasFile, ready: hasFile }}
              role={role} own={own} manageHref="/creator/shorts-market" purchaseId={purchaseId} balance={balance}
            />
          </div>
        </article>
      </div>
    </main>
  );
}
