import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { AdminShortsMarketClient } from "./_client";

export default async function AdminShortsMarketPage() {
  await requireAdmin();
  const db = getDb();
  const items = [...(db.shorts_market_items ?? [])].sort(
    (a, b) => {
      // 심사 중 먼저, 그 다음 최신순
      if (a.status === "pending" && b.status !== "pending") return -1;
      if (a.status !== "pending" && b.status === "pending") return 1;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    }
  );

  const pendingCount = items.filter((i) => i.status === "pending").length;

  return (
    <div className="min-h-screen bg-[#14121a] px-4 py-8">
      <div className="mx-auto max-w-4xl">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-white">숏폼마켓 심사</h1>
          <p className="mt-1 text-sm text-gray-400">
            크리에이터가 등록 신청한 숏폼을 승인하거나 거절하세요.
            {pendingCount > 0 && (
              <span className="ml-2 rounded-full bg-brand-yellow/20 px-2 py-0.5 text-xs font-semibold text-brand-yellow">
                심사 대기 {pendingCount}건
              </span>
            )}
          </p>
        </div>

        <AdminShortsMarketClient items={items} />
      </div>
    </div>
  );
}
