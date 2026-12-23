import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { MarketShell } from "@/components/shorts-market/Market";
import { getCurrentUser } from "@/lib/auth";
import { isSellable } from "@/lib/commerce";
import { getDb } from "@/lib/db";
import { liveBuyer, publicProduct } from "@/lib/live-buyer";
import { activeSeller } from "@/lib/product-orders";
import { displayName } from "@/lib/schema";
import { youtubeId } from "@/lib/youtube";
import { ShopProducts } from "./shop-products";

export const dynamic = "force-dynamic";

function findLink(id: string) {
  const db = getDb();
  const link = db.creator_shorts_links.find((l) => l.id === id);
  return link && link.linked_product_ids.length > 0 && activeSeller(db, link.creator_id) ? link : null;
}

export async function generateMetadata(props: { params: Promise<{ linkId: string }> }): Promise<Metadata> {
  return { title: findLink((await props.params).linkId)?.title || "쇼츠 상품" };
}

/** 크리에이터가 쇼츠에 연결한 상품을 파는 공개 페이지 */
export default async function ShopPage(props: { params: Promise<{ linkId: string }> }) {
  const link = findLink((await props.params).linkId);
  const video = link && youtubeId(link.shorts_url);
  if (!link || !video) notFound();
  const db = getDb();
  const user = await getCurrentUser();
  const products = link.linked_product_ids
    .map((id) => db.products.find((p) => p.id === id))
    .filter((p) => p !== undefined).filter(isSellable).map(publicProduct);

  return (
    <MarketShell theme={db.settings.tower?.theme} role={user?.role}>
      <main className="market-wrap market-detail">
        <Link href="/live-market#shorts" className="my-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gray-600 hover:text-accent-700 md:my-4">
          <ArrowLeft size={18} />라이브 마켓
        </Link>
        <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
          <iframe
            src={`https://www.youtube.com/embed/${video}?rel=0&playsinline=1`}
            title={link.title || "쇼츠 영상"}
            allowFullScreen
            className="mx-auto aspect-[9/16] max-h-[70dvh] w-full rounded-2xl bg-black md:sticky md:top-6"
          />
          <div className="space-y-4">
            <div>
              <h1 className="text-xl font-extrabold leading-snug sm:text-2xl">{link.title || "쇼츠 상품"}</h1>
              <p className="mt-1 text-sm text-gray-600">{displayName(db.profiles.find((p) => p.id === link.creator_id))}님이 소개하는 상품 {products.length}개</p>
            </div>
            <ShopProducts linkId={link.id} products={products} isLoggedIn={!!user} buyer={liveBuyer(db, user)} />
          </div>
        </div>
      </main>
    </MarketShell>
  );
}
