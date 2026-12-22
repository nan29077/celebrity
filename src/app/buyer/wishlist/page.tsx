import { MediaImage } from "@/components/media-image";
import Link from "next/link";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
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
      <PageHeader
        title="찜한 영상"
        description="관심 있는 영상을 모아 보고 가격을 확인하세요."
        action={<LinkButton href="/buyer/mypage" variant="outline">구매자 대시보드</LinkButton>}
      />

      {videos.length === 0 ? (
        <EmptyState
          title="찜한 영상이 없습니다."
          action={<LinkButton href="/shorts-market">숏폼 마켓 둘러보기</LinkButton>}
        />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 sm:gap-4">
          {videos.map((video) => {
            const card = (
              <>
                <MediaImage src={video.thumbnail} alt={video.title} className="aspect-video w-full object-cover" />
                <div className="p-3">
                  <p className="text-sm font-semibold text-gray-800 line-clamp-2">{video.title}</p>
                  <p className="mt-1 text-sm font-bold text-accent-600">{video.price.toLocaleString()}원</p>
                </div>
              </>
            );
            return (
              <div key={video.id} className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
                {video.market ? <Link href={`/shorts-market/${video.id}`} className="block">{card}</Link> : card}
                <form action={toggleWishlistAction} className="border-t border-gray-100">
                  <input type="hidden" name="id" value={video.id} />
                  <button className="min-h-11 w-full py-2.5 text-sm font-semibold text-gray-600 hover:text-accent-700">찜 해제</button>
                </form>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
