import { PageHeader, Badge } from "@/components/ui";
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
    <div>
      <PageHeader
        title="숏폼 마켓 심사"
        description="크리에이터가 등록 신청한 숏폼을 승인하거나 거절하세요."
        action={pendingCount > 0 && <Badge tone="yellow">심사 대기 {pendingCount}건</Badge>}
      />
      <AdminShortsMarketClient items={items} />
    </div>
  );
}
