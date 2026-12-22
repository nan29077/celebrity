import { MediaImage } from "@/components/media-image";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { toggleWishlistAction } from "@/lib/actions/buyer-actions";

export default async function BuyerWishlistPage() {
  const user = await requireRole("buyer");
  const db = getDb();
  const wishlists = (db.buyer_wishlists ?? []).filter((w) => w.buyer_id === user.id);
  const videos = wishlists.flatMap(({ video_id: id }) => {
    const item = db.shorts_market_items?.find((i) => i.id === id && i.status === "approved");
    const video = item ?? db.videos?.find((v) => v.id === id);
    return video ? [{ id, title: video.title, price: video.price, thumbnail: video.thumbnail_url, market: !!item }] : [];
  });

  return (
    <section>
      <div className="max-w-3xl">
        <div className="ws-title mb-5 flex items-center gap-3">
          <Link aria-label="구매자 대시보드" href="/buyer/mypage" className="text-gray-500 hover:text-gray-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-gray-900">찜한 영상</h1>
        </div>

        {videos.length === 0 ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center">
            <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 text-gray-500">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
            </svg>
            <p className="text-gray-500 text-sm">찜한 영상이 없습니다.</p>
            <Link href="/shorts-market" className="mt-3 inline-block text-sm font-semibold text-accent-500 hover:text-accent-600">
              숏폼마켓 둘러보기 →
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {videos.map((video) => {
              const card = (
                <>
                  <MediaImage src={video.thumbnail} alt={video.title} className="h-28 w-full object-cover" />
                  <div className="p-3">
                    <p className="text-xs font-semibold text-gray-800 line-clamp-2">{video.title}</p>
                    <p className="mt-1 text-xs font-bold text-accent-600">{video.price.toLocaleString()}원</p>
                  </div>
                </>
              );
              return (
                <div key={video.id} className="overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm">
                  {video.market ? <Link href={`/shorts-market/${video.id}`} className="block">{card}</Link> : card}
                  <form action={toggleWishlistAction} className="border-t border-gray-100">
                    <input type="hidden" name="id" value={video.id} />
                    <button className="w-full py-2.5 text-xs font-semibold text-gray-600 hover:text-accent-700">찜 해제</button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
