import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Heart } from "lucide-react";
import { MediaImage } from "@/components/media-image";
import { MarketShell } from "@/components/shorts-market/Market";
import { PurchaseButton } from "@/components/shorts-market/purchase-dialog";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { toggleWishlistAction } from "@/lib/actions/buyer-actions";
import { marketVideo, videoOnSale } from "@/lib/market-purchase";
import { formatKRW } from "@/lib/money";
import { PLATFORM_LABELS } from "@/lib/schema";
import { isUploadPath } from "@/lib/uploads";
import { youtubeId } from "@/lib/youtube";

export const dynamic = "force-dynamic";

export default async function ExclusiveVideoPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const user = await getCurrentUser();
  const db = getDb();
  const video = db.videos.find((v) => v.id === id);
  const purchase = user && db.video_purchases.find((p) => p.video_id === id && p.buyer_id === user.id && p.status === "completed");
  // 팔렸거나 판매가 멈춘 영상은 구매한 사람에게만 계속 보인다.
  if (!video || (!videoOnSale(db, video) && !purchase)) notFound();
  const v = marketVideo(db, video);
  const wished = !!user && (db.buyer_wishlists ?? []).some((w) => w.buyer_id === user.id && w.video_id === id);
  const youtube = youtubeId(v.preview ?? "");
  const discount = user ? db.buyer_wallets.find((w) => w.buyer_id === user.id)?.discount_balance ?? 0 : 0;

  return (
    <MarketShell theme={db.settings.tower?.theme} role={user?.role}>
      <main className="market-wrap market-detail">
        <Link href="/shorts-market/videos" className="my-2 inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-gray-600 hover:text-accent-700 md:my-4">
          <ArrowLeft size={18} />독점 영상
        </Link>
        <div className="grid items-start gap-4 md:grid-cols-2 md:gap-6">
          <div className="overflow-hidden rounded-2xl bg-gray-100">
            {youtube ? (
              <iframe src={`https://www.youtube.com/embed/${youtube}?rel=0`} title={v.title} allowFullScreen className="aspect-video w-full" />
            ) : v.preview && /\.(mp4|webm|mov)(\?|$)/i.test(v.preview) && !new URL(v.preview).hostname.endsWith(".test") ? (
              <video src={v.preview} poster={v.thumbnail ?? undefined} aria-label={`${v.title} 미리보기`} controls controlsList="nodownload" playsInline preload="metadata" className="max-h-[80dvh] w-full bg-black" />
            ) : (
              <MediaImage src={v.thumbnail} alt={v.title} className="aspect-video w-full object-cover" />
            )}
          </div>
          <article className="market-card gap-4 p-5 sm:p-7">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="rounded-full bg-accent-50 px-3 py-1 font-bold text-accent-700">독점 판매</span>
              <span className="text-gray-500">{PLATFORM_LABELS[v.platform]} · {v.seconds}초</span>
            </div>
            <h1 className="text-xl font-extrabold leading-snug sm:text-3xl">{v.title}</h1>
            <p className="text-sm font-medium text-gray-600">판매자　<b>{v.creator}</b></p>
            {v.description && <p className="whitespace-pre-wrap break-keep leading-relaxed text-gray-700">{v.description}</p>}
            {v.tags.length > 0 && <p className="text-sm text-gray-500">{v.tags.map((t) => `#${t.replace(/^#/, "")}`).join(" ")}</p>}
            {user?.role === "buyer" && (!purchase || wished) && (
              <form action={toggleWishlistAction}>
                <input type="hidden" name="id" value={v.id} />
                <button aria-pressed={wished} className="flex min-h-11 items-center gap-2 rounded-full border border-accent-200 px-4 text-sm font-semibold text-accent-700">
                  <Heart size={16} fill={wished ? "currentColor" : "none"} />{wished ? "찜 해제" : "찜하기"}
                </button>
              </form>
            )}
            <div className="market-buy">
              <div><span className="text-sm text-gray-600">판매가</span><strong>{formatKRW(v.price)}</strong></div>
              <PurchaseButton
                item={{ kind: "video", id: v.id, title: v.title, description: v.description, price: v.price, file: isUploadPath(video.original_video_url), ready: v.ready }}
                role={user?.role ?? null} own={user?.id === v.creatorId} manageHref="/creator/videos" purchaseId={purchase?.id ?? null} discount={discount}
              />
            </div>
          </article>
        </div>
      </main>
    </MarketShell>
  );
}
