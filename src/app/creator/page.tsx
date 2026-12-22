import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, StatCard, Card, LinkButton } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { formatKRW } from "@/lib/money";
import { statusLabel, statusTone, WALLET_TX_TYPE_LABELS } from "@/lib/labels";
import { displayName } from "@/lib/schema";
import { startSubscriptionAction } from "@/lib/actions/video-actions";
import { ReferralCard } from "@/components/referral-card";
import {
  IconFilm, IconMegaphone, IconDollarSign, IconTrendingUp,
  IconCheckCircle, IconBarChart, IconUsers, IconGlobe,
} from "@/components/icons";

const toneClass: Record<string, string> = {
  gray:   "bg-white/10 text-white/60",
  green:  "bg-green-500/20 text-green-400",
  yellow: "bg-accent-500/20 text-accent-400",
  red:    "bg-red-500/20 text-red-400",
  blue:   "bg-blue-500/20 text-blue-400",
  purple: "bg-purple-500/20 text-purple-400",
};

export default function CreatorDashboard() {
  const user = requireRole("creator");
  const db = getDb();

  const w = db.wallets.find((x) => x.user_id === user.id) ?? {
    pending_balance: 0, available_balance: 0, paid_balance: 0,
  };

  const myVideos      = db.videos.filter((v) => v.creator_id === user.id);
  const myParticipations = (db.campaign_participations ?? []).filter(
    (p) => p.creator_id === user.id
  );
  const mySocials     = db.social_accounts.filter((s) => s.creator_id === user.id);
  const myPayouts     = db.payout_requests.filter((r) => r.user_id === user.id);

  // 최근 수익 거래 5건
  const recentTx = [...db.wallet_transactions]
    .filter((t) => t.user_id === user.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 5);

  // 영상 상태 분류
  const videoStats = {
    available:      myVideos.filter((v) => v.status === "available").length,
    pending_review: myVideos.filter((v) => v.status === "pending_review").length,
    sold:           myVideos.filter((v) => v.status === "sold").length,
    rejected:       myVideos.filter((v) => v.status === "rejected").length,
  };

  // 캠페인 상태 분류 (campaign_participations 기준)
  const campaignStats = {
    applied: myParticipations.filter((p) => p.status === "applied").length,
    approved: myParticipations.filter(
      (p) =>
        p.status === "accepted" ||
        p.status === "video_approved" ||
        p.status === "video_submitted" ||
        p.status === "deploy_submitted"
    ).length,
  };

  // 완료된 캠페인 수익 (campaign_reward 원장 기준)
  const deliveryEarnings = db.wallet_transactions
    .filter((t) => t.user_id === user.id && t.type === "campaign_reward")
    .reduce((sum, t) => sum + t.amount, 0);

  // 추천인 제도
  const referralEnabled = db.settings.referral_system_enabled;
  const referredCount   = db.referral_relations.filter(
    (r) => r.referrer_id === user.id && r.referral_type === "signup"
  ).length;
  const referralEarnings = db.wallet_transactions
    .filter((t) => t.user_id === user.id && t.type === "signup_referral")
    .reduce((sum, t) => sum + t.amount, 0);

  const subEnabled = db.settings.fees.creator.subscription_enabled;
  const subActive  = user.subscription_active_until
    && new Date(user.subscription_active_until) > new Date();

  const now = new Date();
  function daysAgo(iso: string) {
    const diff = now.getTime() - new Date(iso).getTime();
    const days = Math.floor(diff / 86400000);
    if (days === 0) return "오늘";
    if (days === 1) return "어제";
    return `${days}일 전`;
  }

  const totalEarnings = (w.available_balance ?? 0) + (w.pending_balance ?? 0) + (w.paid_balance ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${displayName(user)}님, 환영합니다!`}
        description={`셀러브리티 누적 수익 ${formatKRW(totalEarnings)}`}
      />

      {subEnabled && !subActive && (
        <Card className="border-brand-pink/40 bg-brand-pink/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-white">구독이 필요합니다</div>
              <div className="text-sm text-white/60">
                영상 등록·캠페인 참여를 위해 월 구독({formatKRW(db.settings.fees.creator.subscription_amount)})이 필요합니다.
              </div>
            </div>
            <form action={startSubscriptionAction}>
              <SubmitButton>구독하기</SubmitButton>
            </form>
          </div>
        </Card>
      )}

      {/* 수익 현황 4카드 */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="지급 대기 수익" value={formatKRW(w.pending_balance)} accent="yellow" />
        <StatCard label="지급 가능 수익" value={formatKRW(w.available_balance)} accent="purple" />
        <StatCard label="지급 완료" value={formatKRW(w.paid_balance)} accent="gray" />
        <StatCard label="등록 영상" value={`${myVideos.length}개`} accent="pink" />
      </div>

      {/* 2열 섹션: 영상 현황 + 캠페인 현황 */}
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {/* 영상 상태별 */}
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white">
              <IconFilm size={15} className="text-brand-purple" />
              내 영상 현황
            </h3>
            <LinkButton href="/creator/videos" size="sm" variant="ghost">전체 보기</LinkButton>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "판매 중",     count: videoStats.available,      bg: "bg-green-500/10",  text: "text-green-400",  border: "border-green-500/20" },
              { label: "승인 대기",   count: videoStats.pending_review, bg: "bg-accent-500/10", text: "text-accent-400", border: "border-accent-500/20" },
              { label: "판매 완료",   count: videoStats.sold,           bg: "bg-blue-500/10",   text: "text-blue-400",   border: "border-blue-500/20" },
              { label: "반려됨",      count: videoStats.rejected,       bg: "bg-red-500/10",    text: "text-red-400",    border: "border-red-500/20" },
            ].map(({ label, count, bg, text, border }) => (
              <div key={label} className={`rounded-xl border ${border} ${bg} p-3 text-center`}>
                <div className={`text-2xl font-extrabold ${text}`}>{count}</div>
                <div className={`mt-0.5 text-xs font-semibold ${text}`}>{label}</div>
              </div>
            ))}
          </div>
          <LinkButton href="/creator/videos/new" size="sm" className="mt-4 w-full">+ 영상 등록하기</LinkButton>
        </Card>

        {/* 캠페인 & 배포 */}
        <Card className="lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white">
              <IconMegaphone size={15} className="text-brand-pink" />
              캠페인 현황
            </h3>
            <LinkButton href="/creator/campaigns" size="sm" variant="ghost">전체 보기</LinkButton>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between rounded-xl bg-purple-500/10 px-4 py-3">
              <span className="text-sm text-purple-400">신청중 캠페인</span>
              <span className="font-extrabold text-purple-400">{campaignStats.applied}건</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-green-500/10 px-4 py-3">
              <span className="text-sm text-green-400">승인된 캠페인</span>
              <span className="font-extrabold text-green-400">{campaignStats.approved}건</span>
            </div>
            <div className="flex items-center justify-between rounded-xl bg-blue-500/10 px-4 py-3">
              <span className="text-sm text-blue-400">캠페인 누적 수익</span>
              <span className="font-extrabold text-blue-400">{formatKRW(deliveryEarnings)}</span>
            </div>
          </div>
          <LinkButton href="/creator/campaigns" size="sm" variant="outline" className="mt-4 w-full">캠페인 둘러보기</LinkButton>
        </Card>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* 최근 수익 내역 */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white">
              <IconDollarSign size={15} className="text-green-400" />
              최근 수익 내역
            </h3>
            <LinkButton href="/creator/wallet" size="sm" variant="ghost">전체 보기</LinkButton>
          </div>
          {recentTx.length > 0 ? (
            <div className="space-y-2.5">
              {recentTx.map((t) => (
                <div key={t.id} className="flex items-center gap-3">
                  <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    t.amount >= 0 ? "bg-green-500/10" : "bg-red-500/10"
                  }`}>
                    <IconDollarSign size={13} className={t.amount >= 0 ? "text-green-400" : "text-red-400"} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-sm text-white/70">
                      {WALLET_TX_TYPE_LABELS[t.type] ?? t.type}
                    </div>
                    <div className="text-xs text-white/40">{daysAgo(t.created_at)}</div>
                  </div>
                  <span className={`text-sm font-bold ${t.amount >= 0 ? "text-green-400" : "text-red-400"}`}>
                    {t.amount >= 0 ? "+" : ""}{formatKRW(t.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-white/40">아직 수익 내역이 없습니다.</p>
          )}
        </Card>

        {/* SNS 채널 현황 */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white">
              <IconGlobe size={15} className="text-blue-400" />
              연동 SNS 채널
            </h3>
            <LinkButton href="/creator/social" size="sm" variant="ghost">관리</LinkButton>
          </div>
          {mySocials.length > 0 ? (
            <div className="space-y-3">
              {mySocials.map((s) => {
                const platformColors: Record<string, string> = {
                  youtube: "bg-red-500/10 text-red-400 border-red-500/20",
                  instagram: "bg-pink-500/10 text-pink-400 border-pink-500/20",
                  tiktok: "bg-white/5 text-white/60 border-white/10",
                };
                const platformLabels: Record<string, string> = {
                  youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok",
                };
                return (
                  <div key={s.id} className="flex items-center gap-3">
                    <div className={`shrink-0 rounded-lg border px-2 py-1 text-xs font-bold ${platformColors[s.platform] ?? "bg-white/5 text-white/60 border-white/10"}`}>
                      {platformLabels[s.platform] ?? s.platform}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="truncate text-sm font-semibold text-white">{s.account_name}</div>
                      <div className="text-xs text-white/40">팔로워 {s.follower_count.toLocaleString("ko-KR")}명</div>
                    </div>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${toneClass[statusTone(s.verified_status)]}`}>
                      {statusLabel(s.verified_status)}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="text-center py-4">
              <p className="text-sm text-white/40 mb-3">등록된 SNS 채널이 없습니다.</p>
              <LinkButton href="/creator/social" size="sm">채널 등록하기</LinkButton>
            </div>
          )}
          {mySocials.length > 0 && (
            <LinkButton href="/creator/social" size="sm" variant="outline" className="mt-3 w-full">채널 추가/관리</LinkButton>
          )}
        </Card>
      </div>

      {/* 출금 현황 */}
      {myPayouts.length > 0 && (
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-white">
              <IconTrendingUp size={15} className="text-brand-purple" />
              출금 신청 내역
            </h3>
            <LinkButton href="/creator/wallet" size="sm" variant="ghost">전체 보기</LinkButton>
          </div>
          <div className="space-y-2.5">
            {myPayouts.slice(0, 3).map((p) => (
              <div key={p.id} className="flex items-center gap-3">
                <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${toneClass[statusTone(p.status)]}`}>
                  <IconCheckCircle size={13} />
                </div>
                <div className="flex-1">
                  <div className="text-sm text-white/70">{p.bank_name} · {p.account_holder}</div>
                  <div className="text-xs text-white/40">{daysAgo(p.requested_at)}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-white">{formatKRW(p.amount)}</div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${toneClass[statusTone(p.status)]}`}>
                    {statusLabel(p.status)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 추천인 카드 */}
      {referralEnabled && (
        <ReferralCard
          referralCode={user.referral_code}
          referredCount={referredCount}
          referralEarnings={referralEarnings}
        />
      )}
    </div>
  );
}
