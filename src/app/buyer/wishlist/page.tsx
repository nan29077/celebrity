import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default function BuyerWishlistPage() {
  const user = requireRole("buyer");
  const db = getDb();
  const wishlists = (db.buyer_wishlists ?? []).filter((w) => w.buyer_id === user.id);
  const videos = wishlists.map((w) => db.videos?.find((v) => v.id === w.video_id)).filter(Boolean);

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mb-5 flex items-center gap-3">
          <Link href="/buyer/mypage" className="text-gray-400 hover:text-gray-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-gray-900">찜한 영상</h1>
        </div>

        {videos.length === 0 ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center">
            <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 text-gray-300">
              <path d="M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z" />
            </svg>
            <p className="text-gray-400 text-sm">찜한 영상이 없습니다.</p>
            <Link href="/shorts-market" className="mt-3 inline-block text-sm font-semibold text-accent-500 hover:text-accent-600">
              숏폼마켓 둘러보기 →
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {videos.map((video) => video && (
              <div key={video.id} className="rounded-xl bg-white border border-gray-100 shadow-sm overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={video.thumbnail_url ?? ""} alt={video.title} className="h-28 w-full object-cover" />
                <div className="p-3">
                  <p className="text-xs font-semibold text-gray-800 line-clamp-2">{video.title}</p>
                  <p className="mt-1 text-xs font-bold text-accent-600">{video.price.toLocaleString()}원</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
