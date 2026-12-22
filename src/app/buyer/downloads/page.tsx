import { MediaImage } from "@/components/media-image";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { buyerPurchases } from "@/lib/buyer-purchases";
import { OpenVideoButton } from "@/components/open-video-button";

export default async function BuyerDownloadsPage() {
  const user = await requireRole("buyer");
  const db = getDb();
  const completedPurchases = buyerPurchases(db, user.id).filter((p) => p.status === "completed");

  return (
    <section>
      <PageHeader
        title="구매 영상 열기"
        description="구매가 완료된 영상과 열람 횟수를 확인하세요."
        action={<LinkButton href="/buyer/mypage" variant="outline">구매자 대시보드</LinkButton>}
      />

      {completedPurchases.length === 0 ? (
        <EmptyState
          title="열 수 있는 영상이 없습니다."
          action={<LinkButton href="/buyer/purchases">구매 내역 보기</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {completedPurchases.map((purchase) => {
            return (
              <div key={purchase.id} className="ws-card grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border border-gray-200 bg-white p-4 sm:grid-cols-[auto_minmax(0,1fr)_auto] sm:p-5">

                <MediaImage
                  src={purchase.thumbnail}
                  alt={purchase.title}
                  className="h-16 w-20 sm:w-24 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 line-clamp-2">{purchase.title}</p>
                  <p className="mt-1 text-xs text-gray-500">열람 {purchase.download_count}회 · {new Date(purchase.created_at).toLocaleDateString("ko-KR")} 구매</p>
                </div>
                <div className="col-span-full sm:col-span-1"><OpenVideoButton id={purchase.id} available={!!purchase.url} file={purchase.file} className="brand-primary min-h-11 w-full px-4 py-2 text-sm" /></div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
