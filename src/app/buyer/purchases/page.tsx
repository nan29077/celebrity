import { MediaImage } from "@/components/media-image";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { buyerPurchases } from "@/lib/buyer-purchases";

export default async function BuyerPurchasesPage() {
  const user = await requireRole("buyer");
  const db = getDb();
  const purchases = buyerPurchases(db, user.id);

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
    <section>
      <PageHeader
        title="영상 구매 내역"
        description="구매한 영상의 결제 상태와 열람 횟수를 확인하세요."
        action={<LinkButton href="/buyer/mypage" variant="outline">구매자 대시보드</LinkButton>}
      />

      {purchases.length === 0 ? (
        <EmptyState
          title="구매한 영상이 없습니다."
          action={<LinkButton href="/shorts-market">숏폼 마켓 둘러보기</LinkButton>}
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {purchases.map((purchase) => {
            return (
              <div key={purchase.id} className="ws-card flex gap-3 border border-gray-200 bg-white p-4 sm:gap-4 sm:p-5">

                <MediaImage
                  src={purchase.thumbnail}
                  alt={purchase.title}
                  className="h-20 w-20 sm:w-24 rounded-xl object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-900 line-clamp-2">{purchase.title}</p>
                  <p className="mt-1 text-xs text-gray-500">{new Date(purchase.created_at).toLocaleDateString("ko-KR")}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-accent-600">{purchase.amount.toLocaleString()}원</span>
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[purchase.status] ?? "bg-gray-100 text-gray-500"}`}>
                      {STATUS_LABELS[purchase.status] ?? purchase.status}
                    </span>
                    {purchase.download_count > 0 && (
                      <span className="text-xs text-gray-500">열람 {purchase.download_count}회</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
