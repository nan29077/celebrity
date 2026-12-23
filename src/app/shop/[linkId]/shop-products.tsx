"use client";

import { useState } from "react";
import { MediaImage } from "@/components/media-image";
import { LivePurchase, type LiveBuyer } from "@/app/live/[broadcastId]/LivePurchase";
import { formatKRW } from "@/lib/money";
import type { Product } from "@/lib/schema";

export function ShopProducts({ linkId, products, isLoggedIn, buyer }: {
  linkId: string; products: Product[]; isLoggedIn: boolean; buyer: LiveBuyer | null;
}) {
  const [target, setTarget] = useState<Product | null>(null);
  if (!products.length) return <p className="rounded-2xl border border-gray-200 bg-white p-8 text-center text-sm text-gray-600">지금 판매 중인 상품이 없습니다.</p>;
  return (
    <>
      <ul className="space-y-3">
        {products.map((p) => (
          <li key={p.id} className="flex gap-4 rounded-2xl border border-gray-200 bg-white p-4">
            <MediaImage product src={p.main_image_url} alt={p.name} className="h-24 w-24 shrink-0 rounded-xl object-cover" />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <h2 className="line-clamp-2 text-sm font-bold sm:text-base">{p.name}</h2>
              {p.summary && <p className="line-clamp-2 text-xs text-gray-500">{p.summary}</p>}
              <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
                <span className="font-extrabold text-accent-700">
                  {p.retail_price > p.price && <span className="mr-1 text-xs font-normal text-gray-500 line-through">{formatKRW(p.retail_price)}</span>}
                  {formatKRW(p.price)}
                </span>
                {p.stock > 0
                  ? <button type="button" aria-haspopup="dialog" onClick={() => setTarget(p)} className="brand-primary min-h-11 px-4 text-sm">구매하기</button>
                  : <span className="text-sm font-semibold text-gray-500">품절</span>}
              </div>
            </div>
          </li>
        ))}
      </ul>
      {target && (
        <LivePurchase key={target.id} source={{ field: "shortsLinkId", id: linkId }} product={target}
          isLoggedIn={isLoggedIn} buyer={buyer} onClose={() => setTarget(null)} />
      )}
    </>
  );
}
