import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { Users, Video, ShoppingBag, Clapperboard, Megaphone, Wallet, Landmark, FileText, ChevronRight } from "lucide-react";
import { Welcome, Trend, Metrics, Breakdown } from "@/components/dashboard";
import { StatCard, Card, LinkButton } from "@/components/ui";
import { adminStats } from "@/lib/queries";
import { formatKRW } from "@/lib/money";
import { getDb } from "@/lib/db";
import { statusLabel, statusTone, CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import { IconUsers, IconFilm, IconMegaphone, IconBarChart, IconShield, IconDollarSign, IconCreditCard, IconClipboard, IconBuilding, IconZap } from "@/components/icons";

const toneClass: Record<string, string> = {
  gray:   "bg-gray-100 text-gray-600",
  green:  "bg-green-50 text-green-700",
  yellow: "bg-accent-50 text-accent-700",
  red:    "bg-red-50 text-red-700",
  blue:   "bg-blue-50 text-blue-700",
  purple: "bg-purple-50 text-purple-700",
};

export default async function AdminDashboard() {
  await requireAdmin();
  const s = adminStats();
  const db = getDb();

  // 최근 가입 회원 5명
  const recentMembers = [...db.profiles]
    .filter((p) => p.role === "creator" || p.role === "buyer")
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  // 처리 대기 항목
  const pendingVideos    = db.videos.filter((v) => v.status === "pending_review");
  const pendingCampaigns = db.ad_campaigns.filter((c) => c.status === "admin_review");
  const pendingPayouts   = db.payout_requests.filter((r) => ["requested","approved"].includes(r.status));
  const pendingPayoutAmt = pendingPayouts.filter((r) => r.status === "requested").reduce((sum, r) => sum + r.amount, 0);
  // 서비스 이용대금: 입금 대기 / 견적 대기
  const serviceOrders    = db.service_orders ?? [];
  const pendingDeposits  = serviceOrders.filter((o) => o.status === "awaiting_deposit");
  const pendingDepositAmt = pendingDeposits.reduce((sum, o) => sum + o.total_amount, 0);
  const pendingQuotes    = serviceOrders.filter((o) => o.status === "quote_requested");

  // 최근 캠페인 5건
  const recentCampaigns = [...db.ad_campaigns]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  // 플랫폼별 캠페인 수
  const platformCount: Record<string, number> = { youtube: 0, instagram: 0, tiktok: 0 };
  db.ad_campaigns.forEach((c) => c.platforms.forEach((p) => { platformCount[p] = (platformCount[p] ?? 0) + 1; }));

  // 수익 요약
  const totalCreatorEarnings = db.wallet_transactions
    .filter((t) => t.amount > 0)
    .reduce((sum, t) => sum + t.amount, 0);

  const totalPointCharged = db.point_transactions
    .filter((t) => t.type === "charge")
    .reduce((sum, t) => sum + t.amount, 0);

  const roleLabelMap: Record<string, string> = {
    creator: "크리에이터", buyer: "구매자",
  };

  const now = new Date();
  function daysAgo(iso: string) {
    const diff = now.getTime() - new Date(iso).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "오늘";
    if (days === 1) return "어제";
    return `${days}일 전`;
  }

  const queue = [
    { label: "영상 승인", count: pendingVideos.length, href: "/admin/videos", icon: Clapperboard },
    { label: "광고 검수", count: pendingCampaigns.length, href: "/admin/campaigns?status=review", icon: Megaphone },
    { label: "출금 신청", count: pendingPayouts.length, href: "/admin/payouts", icon: Wallet, amount: pendingPayoutAmt },
    { label: "입금 확인", count: pendingDeposits.length, href: "/admin/service-payments", icon: Landmark, amount: pendingDepositAmt },
    { label: "견적 요청", count: pendingQuotes.length, href: "/admin/service-payments", icon: FileText },
  ];
  const pending = queue.reduce((sum, item) => sum + item.count, 0);
  return (
    <div className="dash">
      <div className="ops-overview">
        <Welcome room="about" label="Admin Center" title="셀러브리티 운영실"
          description={pending ? <>확인할 요청이 <strong>{pending}건</strong> 있어요.</> : "대기 중인 요청이 없어요."}
          primary={["광고 등록", "/admin/campaigns/new"]} secondary={["사이트 관리", "/admin/site"]} />
        <section className="ops-queue dash-panel">
          <h2>처리 대기<span>{pending}건</span></h2>
          {queue.map(({label, count, href, icon: Icon, amount}) => (
            <Link key={label} href={href}>
              <i><Icon size={16} /></i>{label}
              <small>{amount ? formatKRW(amount) : null}</small>
              <strong data-empty={!count}>{count}건</strong><ChevronRight size={15} />
            </Link>
          ))}
        </section>
      </div>
      <Metrics items={[
        [Users, "전체 회원", s.totalMembers + "명", "/admin/members"],
        [Video, "크리에이터", s.creators + "명", "/admin/members?tab=creator"],
        [Megaphone, "운영 캠페인", db.ad_campaigns.length + "건", "/admin/campaigns/overview"],
        [ShoppingBag, "구매자", s.buyers + "명", "/admin/members?tab=buyer"],
      ]} />
      <div className="dash-charts">
        <Trend initialDays={90} title="신규 가입" unit="명" rows={db.profiles.filter(p => p.role === "creator" || p.role === "buyer")
          .map(p => ({ created_at: p.created_at, amount: 1 }))} />
        <Breakdown title="회원 구성" total={s.totalMembers} href="/admin/members" data={[
          ["크리에이터", s.creators], ["구매자", s.buyers],
        ]} />
      </div>

      {/* 콘텐츠 & 광고 통계 */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-900">
          <IconFilm size={16} className="text-brand-pink" />
          콘텐츠 & 광고
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="판매중 영상" value={`${s.videosForSale}개`} accent="purple" />
          <StatCard label="승인대기 영상" value={`${pendingVideos.length}개`} accent="yellow" />
          <StatCard label="진행중 캠페인" value={`${s.activeCampaigns}개`} accent="pink" />
          <StatCard label="검토대기 캠페인" value={`${pendingCampaigns.length}개`} accent="gray" />
        </div>
      </div>

      {/* 재무 현황 */}
      <div>
        <h2 className="mb-3 flex items-center gap-2 text-base font-bold text-gray-900">
          <IconBarChart size={16} className="text-green-600" />
          재무 현황
        </h2>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="캠페인 포인트 충전" value={formatKRW(totalPointCharged)} accent="purple" />
          <StatCard label="광고 총 집행액" value={formatKRW(s.totalAdSpend)} accent="pink" />
          <StatCard label="크리에이터 수익 합산" value={formatKRW(totalCreatorEarnings)} accent="yellow" />
          <StatCard label="정산 대기 금액" value={formatKRW(s.pendingPayout)} accent="gray" />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* 최근 가입 회원 */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-gray-900">
              <IconUsers size={15} className="text-accent-600" />
              최근 가입 회원
            </h3>
            <LinkButton href="/admin/members" size="sm" variant="ghost">전체 보기</LinkButton>
          </div>
          <div className="space-y-2.5">
            {recentMembers.map((m) => (
              <div key={m.id} className="flex items-center gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-accent-600 text-xs font-bold text-white">
                  {m.name.slice(0, 1)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="truncate text-sm font-semibold text-gray-900">{m.name}</div>
                  <div className="text-xs text-gray-500">{m.email}</div>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${toneClass[statusTone(m.status)]}`}>
                    {roleLabelMap[m.role] ?? m.role}
                  </span>
                  <span className="text-xs text-gray-500">{daysAgo(m.created_at)}</span>
                </div>
              </div>
            ))}
            {recentMembers.length === 0 && (
              <p className="text-sm text-gray-500">등록된 회원이 없습니다.</p>
            )}
          </div>
        </Card>

        {/* 최근 캠페인 */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-gray-900">
              <IconMegaphone size={15} className="text-brand-pink" />
              최근 캠페인
            </h3>
            <LinkButton href="/admin/campaigns" size="sm" variant="ghost">전체 보기</LinkButton>
          </div>
          <div className="space-y-2.5">
            {recentCampaigns.map((c) => (
              <div key={c.id} className="flex items-start gap-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-yellow-50">
                  <IconMegaphone size={14} className="text-yellow-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="truncate text-sm font-semibold text-gray-900">{c.title}</div>
                  <div className="text-xs text-gray-500">{CAMPAIGN_TYPE_LABELS[c.campaign_type]} · {formatKRW(c.total_cost)}</div>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${toneClass[statusTone(c.status)]}`}>
                  {statusLabel(c.status)}
                </span>
              </div>
            ))}
            {recentCampaigns.length === 0 && (
              <p className="text-sm text-gray-500">등록된 캠페인이 없습니다.</p>
            )}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card>
          <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
            <IconBuilding size={15} className="text-accent-600" />광고 운영
          </h3>
          <div className="grid gap-3">
            <LinkButton href="/admin/campaigns/new">새 광고 등록</LinkButton>
            <LinkButton href="/admin/campaigns/manage" variant="outline">참여자 선발 및 검수</LinkButton>
            <LinkButton href="/admin/campaigns/budget" variant="outline">광고 예산 충전</LinkButton>
          </div>
        </Card>

        {/* 플랫폼별 캠페인 */}
        <Card>
          <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
            <IconZap size={15} className="text-brand-pink" />
            플랫폼별 캠페인
          </h3>
          <div className="space-y-3">
            {[
              { key: "youtube", label: "YouTube Shorts", color: "bg-red-50 text-red-700 border-red-500/30" },
              { key: "instagram", label: "Instagram Reels", color: "bg-pink-50 text-pink-700 border-pink-500/30" },
              { key: "tiktok", label: "TikTok", color: "bg-gray-100 text-gray-600 border-gray-200" },
            ].map(({ key, label, color }) => {
              const count = platformCount[key] ?? 0;
              const total = db.ad_campaigns.length || 1;
              const pct = Math.round((count / total) * 100);
              return (
                <div key={key}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className={`rounded-full border px-2 py-0.5 text-xs font-semibold ${color}`}>{label}</span>
                    <span className="font-bold text-gray-600">{count}건</span>
                  </div>
                  <div className="h-1.5 w-full rounded-full bg-gray-100">
                    <div className="h-1.5 rounded-full bg-gradient-to-r from-rose-500 to-accent-600" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </Card>

        {/* 빠른 실행 */}
        <Card>
          <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
            <IconShield size={15} className="text-accent-600" />
            빠른 실행
          </h3>
          <div className="space-y-2">
            {[
              { href: "/admin/videos",   label: "영상 승인 관리",  Icon: IconFilm,      badge: pendingVideos.length },
              { href: "/admin/campaigns",label: "광고 검수",      Icon: IconMegaphone, badge: pendingCampaigns.length },
              { href: "/admin/payouts",  label: "출금 정산 처리",  Icon: IconCreditCard,badge: pendingPayouts.length },
              { href: "/admin/service-payments", label: "서비스 이용대금", Icon: IconDollarSign, badge: pendingDeposits.length + pendingQuotes.length },
              { href: "/admin/members",  label: "회원 관리",        Icon: IconUsers,     badge: 0 },
              { href: "/admin/settings", label: "정책 설정",        Icon: IconClipboard, badge: 0 },
            ].map(({ href, label, Icon, badge }) => (
              <a
                key={href}
                href={href}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium text-gray-600 transition hover:bg-accent-50"
              >
                <Icon size={15} className="shrink-0 text-gray-500" />
                <span className="flex-1">{label}</span>
                {badge > 0 && (
                  <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">{badge}</span>
                )}
              </a>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
