import Link from "next/link";
import { Film } from "lucide-react";
import { MediaImage } from "@/components/media-image";
import { MarketHero, MarketShell } from "@/components/shorts-market/Market";
import { MarketTabs } from "@/components/shorts-market/market-tabs";
import { ShortsMarketFooter } from "@/components/shorts-market/ShortsMarketFooter";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { marketVideo, videoOnSale } from "@/lib/market-purchase";
import { formatKRW } from "@/lib/money";
import { PLATFORM_LABELS } from "@/lib/schema";
import { marketFooter } from "@/lib/seed";

export const metadata = { title: "독점 영상" };
export const dynamic = "force-dynamic";

export default async function ExclusiveVideosPage() {
  const user = await getCurrentUser();
  const db = getDb();
  const videos = db.videos.filter((v) => videoOnSale(db, v))
    .sort((a, b) => b.created_at.localeCompare(a.created_at)).map((v) => marketVideo(db, v));
  return (
    <MarketShell theme={db.settings.tower?.theme} role={user?.role}>
      <main className="market-wrap market-main">
        <MarketHero market="shorts"><MarketTabs current="videos" /></MarketHero>
        <section>
          <h1 className="market-heading"><Film size={22} />독점 영상 <span>{videos.length}개</span></h1>
          <p className="mb-4 break-keep text-sm text-gray-600">한 명에게만 판매하는 영상입니다. 구매하면 목록에서 바로 내려갑니다.</p>
          {videos.length === 0 ? (
            <p className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-sm text-gray-600">지금 판매 중인 독점 영상이 없습니다.</p>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
              {videos.map((v) => (
                <Link key={v.id} href={`/shorts-market/videos/${v.id}`} className="market-card group">
                  <div className="relative aspect-video overflow-hidden bg-gray-100">
                    <MediaImage src={v.thumbnail} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                    {!v.ready && <span className="absolute left-2 top-2 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">원본 준비 중</span>}
                  </div>
                  <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
                    <h2 className="line-clamp-2 text-sm font-bold leading-snug group-hover:text-accent-700 sm:text-base">{v.title}</h2>
                    <p className="line-clamp-1 text-xs text-gray-500 sm:text-sm">{v.creator}</p>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-2">
                      <span className="text-xs text-gray-500">{PLATFORM_LABELS[v.platform]} · {v.seconds}초</span>
                      <span className="text-sm font-bold text-accent-700 sm:text-base">{formatKRW(v.price)}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </main>
      <ShortsMarketFooter settings={marketFooter(db.settings.shorts_market_footer)} />
    </MarketShell>
  );
}
