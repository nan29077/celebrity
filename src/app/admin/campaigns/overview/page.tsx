import Link from "next/link";
import { ChartNoAxesCombined, Coins, Megaphone, Radio } from "lucide-react";
import { Welcome, Trend, Metrics, Breakdown } from "@/components/dashboard";
import { LinkButton, StatusBadge } from "@/components/ui";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adSpend } from "@/lib/queries";
import { formatKRW, formatPoint } from "@/lib/money";

export default async function AdvertisingOverview() {
  const admin = await requireAdmin();
  const db = getDb();
  const balance = db.point_wallets.find(w => w.advertiser_id === admin.id)?.point_balance ?? 0;
  const campaigns = [...db.ad_campaigns].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const active = campaigns.filter(c => ["published", "recruiting", "in_progress", "submitted"].includes(c.status)).length;
  const pending = campaigns.filter(c => c.status === "admin_review").length;
  const completed = campaigns.filter(c => c.status === "completed").length;
  const spend = adSpend(db);
  const total = spend.reduce((sum, t) => sum - t.amount, 0);
  // 환불은 등록한 날의 집행액에서 뺀다.
  const rows = spend.filter(t => t.type === "spend").map(t => ({
    created_at: t.created_at,
    amount: Math.max(0, -t.amount - spend.reduce((sum, r) => r.type === "refund" && r.campaign_id === t.campaign_id ? sum + r.amount : sum, 0)),
  }));

  return (
    <div className="dash">
      <Welcome room="consult" title="광고 운영 현황" label="Campaign Studio"
        description={<>진행 중인 광고 <strong>{active}건</strong> · 게시 대기 <strong>{pending}건</strong></>}
        primary={["광고 등록", "/admin/campaigns/new"]} secondary={["광고 검수", "/admin/campaigns"]} />
      <Metrics items={[
        [Coins, "내 광고 예산", formatPoint(balance), "/admin/campaigns/budget"],
        [Megaphone, "전체 캠페인", campaigns.length + "건", "/admin/campaigns"],
        [Radio, "진행 중", active + "건", "/admin/campaigns/manage"],
        [ChartNoAxesCombined, "누적 집행액", formatKRW(total), "/admin/points"],
      ]} />
      <div className="dash-charts">
        <Trend title="광고 집행액" unit="원" initialDays={90} rows={rows} />
        <Breakdown title="캠페인 현황" href="/admin/campaigns" total={campaigns.length}
          data={[["진행 중", active], ["게시 대기", pending], ["완료", completed]]} />
      </div>
      <section className="dash-panel">
        <h2>최근 광고<Link href="/admin/campaigns/manage">참여자·결과물 검수 →</Link></h2>
        {campaigns.slice(0,5).map(c => (
          <Link href={"/admin/campaigns/" + c.id} key={c.id}
            className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-3 text-sm">
            <span className="min-w-0 flex-1 break-words font-semibold">{c.title}</span><StatusBadge status={c.status} />
          </Link>
        ))}
        {!campaigns.length && <p className="mt-3 text-sm text-gray-500">아직 등록한 광고가 없어요.</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <LinkButton href="/admin/campaigns/budget">예산 충전</LinkButton>
          <LinkButton href="/admin/points" variant="outline">전체 거래 내역</LinkButton>
        </div>
      </section>
    </div>
  );
}
