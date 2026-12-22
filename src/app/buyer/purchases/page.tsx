import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";

export default function BuyerPurchasesPage() {
  const user = requireRole("buyer");
  const db = getDb();
  const purchases = (db.video_purchases ?? [])
    .filter((p) => p.buyer_id === user.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const STATUS_LABELS: Record<string, string> = {
    pending: "결제 대기",
    paid: "결제 완료",
    completed: "완료",
    refunded: "환불",
  };
  const STATUS_STYLES: Record<string, string> = {
    pending: "bg-accent-50 text-accent-700",
    paid: "bg-blue-50 text-blue-700",
    completed: "bg-green-50 text-green-700",
    refunded: "bg-gray-100 text-gray-500",
  };

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mb-5 flex items-center gap-3">
          <Link href="/buyer/mypage" className="text-gray-400 hover:text-gray-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-gray-900">영상 구매 내역</h1>
        </div>

        {purchases.length === 0 ? (
          <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center">
            <p className="text-gray-400 text-sm">구매한 영상이 없습니다.</p>
            <Link href="/shorts-market" className="mt-3 inline-block text-sm font-semibold text-accent-500 hover:text-accent-600">
              숏폼마켓 바로가기 →
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {purchases.map((purchase) => {
              const video = db.videos?.find((v) => v.id === purchase.video_id);
              return (
                <div key={purchase.id} className="rounded-2xl bg-white border border-gray-100 shadow-sm p-5 flex gap-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={video?.thumbnail_url ?? "https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=200&q=80"}
                    alt={video?.title ?? "영상"}
                    className="h-20 w-32 rounded-xl object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-gray-900 line-clamp-2">{video?.title ?? "삭제된 영상"}</p>
                    <p className="mt-1 text-xs text-gray-400">{new Date(purchase.created_at).toLocaleDateString("ko-KR")}</p>
                    <div className="mt-2 flex items-center gap-3 flex-wrap">
                      <span className="text-sm font-bold text-accent-600">{purchase.amount.toLocaleString()}원</span>
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[purchase.status] ?? "bg-gray-100 text-gray-500"}`}>
                        {STATUS_LABELS[purchase.status] ?? purchase.status}
                      </span>
                      {purchase.download_count > 0 && (
                        <span className="text-xs text-gray-400">다운로드 {purchase.download_count}회</span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
