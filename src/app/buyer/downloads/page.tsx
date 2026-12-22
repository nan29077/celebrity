import { MediaImage } from "@/components/media-image";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { DownloadButton } from "./DownloadButton";

export default function BuyerDownloadsPage() {
  const user = requireRole("buyer");
  const db = getDb();
  const completedPurchases = (db.video_purchases ?? [])
    .filter((p) => p.buyer_id === user.id && p.status === "completed")
    .sort((a, b) => new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime());

  return (
    <section>
      <div className="max-w-3xl">
        <div className="ws-title mb-5 flex items-center gap-3">
          <Link aria-label="구매자 대시보드" href="/buyer/mypage" className="text-gray-500 hover:text-gray-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-gray-900">다운로드 가능 영상</h1>
        </div>

        {completedPurchases.length === 0 ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center">
            <p className="text-gray-500 text-sm">다운로드 가능한 영상이 없습니다.</p>
            <Link href="/buyer/purchases" className="mt-3 inline-block text-sm font-semibold text-accent-500 hover:text-accent-600">
              구매 내역 보기 →
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {completedPurchases.map((purchase) => {
              const video = db.videos?.find((v) => v.id === purchase.video_id);
              return (
                <div key={purchase.id} className="rounded-2xl bg-white border border-gray-100 shadow-sm p-4 flex gap-3 sm:p-5 sm:gap-4 items-center">

                  <MediaImage
                    src={video?.thumbnail_url ?? undefined}
                    alt={video?.title ?? "영상"}
                    className="h-16 w-24 rounded-xl object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 line-clamp-2">{video?.title ?? "삭제된 영상"}</p>
                    <p className="mt-1 text-xs text-gray-500">다운로드 {purchase.download_count}회 · {new Date(purchase.created_at).toLocaleDateString("ko-KR")} 구매</p>
                  </div>
                  <DownloadButton />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
