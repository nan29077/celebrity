import { Wallet, CircleDollarSign, Clock3, Clapperboard } from "lucide-react";
import { Welcome, Trend, Metrics, Breakdown } from "@/components/dashboard";
import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Card, LinkButton } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { formatKRW } from "@/lib/money";
import { payoutLabel, statusLabel, statusTone } from "@/lib/labels";
import { isPurchase, walletTxLabel } from "@/lib/queries";
import { displayName } from "@/lib/schema";
import { startSubscriptionAction } from "@/lib/actions/video-actions";
import { partnerReward } from "@/lib/partner";
import { ReferralCard } from "@/components/referral-card";
import { IconDollarSign, IconTrendingUp, IconCheckCircle, IconGlobe } from "@/components/icons";

const toneClass: Record<string, string> = {
  gray:   "bg-gray-100 text-gray-600",
  green:  "bg-green-50 text-green-700",
  yellow: "bg-accent-50 text-accent-700",
  red:    "bg-red-50 text-red-700",
  blue:   "bg-blue-50 text-blue-700",
  purple: "bg-purple-50 text-purple-700",
};

export default async function CreatorDashboard() {
  const user = await requirePartner();
  const db = getDb();

  const w = db.wallets.find((x) => x.user_id === user.id) ?? {
    pending_balance: 0, available_balance: 0, paid_balance: 0,
  };

  const myVideos      = db.videos.filter((v) => v.creator_id === user.id);
  const myParticipations = (db.campaign_participations ?? []).filter(
    (p) => p.creator_id === user.id
  );
  const mySocials     = db.social_accounts.filter((s) => s.creator_id === user.id);
  const myPayouts     = db.payout_requests.filter((r) => r.user_id === user.id)
    .sort((a, b) => b.requested_at.localeCompare(a.requested_at));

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
    .filter((t) => t.user_id === user.id && t.type === "signup_referral" && t.status !== "cancelled")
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

  // 출금을 신청해 이체를 기다리는 금액도 번 돈이다.
  const requested = myPayouts.filter((r) => r.status === "requested" || r.status === "approved").reduce((sum, r) => sum + r.amount, 0);
  const totalEarnings = w.available_balance + w.pending_balance + w.paid_balance + requested;

  return (
    <div className="dash">
      <Welcome room="studio" label="Creator Studio" title={displayName(user) + "님, 반가워요!"}
        description={<>지금까지 쌓은 수익은 <strong>{formatKRW(totalEarnings)}</strong>이에요.</>}
        primary={["영상 등록하기", "/creator/videos/new"]} secondary={["캠페인 찾기", "/creator/campaigns"]} />

      {subEnabled && !subActive && (
        <Card className="border-brand-pink/40 bg-brand-pink/5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="font-semibold text-gray-900">구독이 필요합니다</div>
              <div className="text-sm text-gray-600">
                영상 등록·캠페인 참여를 위해 월 구독({formatKRW(db.settings.fees.creator.subscription_amount)})이 필요합니다.
              </div>
            </div>
            <form action={startSubscriptionAction}>
              <SubmitButton>구독하기</SubmitButton>
            </form>
          </div>
        </Card>
      )}

      <Metrics items={[
        [Wallet, "지급 가능 수익", formatKRW(w.available_balance), "/creator/wallet"],
        [Clock3, "지급 대기 수익", formatKRW(w.pending_balance), "/creator/wallet"],
        [CircleDollarSign, "지급 완료", formatKRW(w.paid_balance), "/creator/wallet"],
        [Clapperboard, "등록 영상", myVideos.length + "개", "/creator/videos"],
      ]} />
      <div className="dash-charts">
        <Trend title="수익 추이" unit="원" rows={db.wallet_transactions.filter(t => t.user_id === user.id && t.amount > 0 && t.status !== "cancelled" && !isPurchase(t))} />
        <Breakdown title="영상 현황" href="/creator/videos" total={myVideos.length} data={[
          ["판매 중", videoStats.available], ["승인 대기", videoStats.pending_review],
          ["판매 완료", videoStats.sold], ["반려", videoStats.rejected],
        ]} />
      </div>
      <section className="dash-panel">
        <h2>캠페인 참여 현황<LinkButton href="/creator/campaigns" variant="ghost" size="sm">전체 보기</LinkButton></h2>
        <div className="mt-3 grid grid-cols-2 gap-3 text-sm text-gray-600 sm:grid-cols-3">
          <p>신청 대기<strong className="ml-3 text-base text-gray-900">{campaignStats.applied}건</strong></p>
          <p>참여 승인<strong className="ml-3 text-base text-gray-900">{campaignStats.approved}건</strong></p>
          <p className="col-span-2 sm:col-auto">캠페인 수익<strong className="ml-3 text-base text-accent-600">{formatKRW(deliveryEarnings)}</strong></p>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        {/* 최근 수익 내역 */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-gray-900">
              <IconDollarSign size={15} className="text-green-700" />
              최근 수익 내역
            </h3>
            <LinkButton href="/creator/wallet" size="sm" variant="ghost">전체 보기</LinkButton>
          </div>
          {recentTx.length > 0 ? (
            <div className="space-y-2.5">
              {recentTx.map((t) => (
                <div key={t.id} className="flex items-center gap-3">
                  <div className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${
                    t.amount >= 0 ? "bg-green-50" : "bg-red-50"
                  }`}>
                    <IconDollarSign size={13} className={t.amount >= 0 ? "text-green-700" : "text-red-700"} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="truncate text-sm text-gray-600">
                      {walletTxLabel(t)}
                    </div>
                    <div className="text-xs text-gray-500">{daysAgo(t.created_at)}</div>
                  </div>
                  <span className={`text-sm font-bold ${t.amount >= 0 ? "text-green-700" : "text-red-700"}`}>
                    {t.amount >= 0 ? "+" : ""}{formatKRW(t.amount)}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">아직 수익 내역이 없습니다.</p>
          )}
        </Card>

        {/* SNS 채널 현황 */}
        <Card>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="flex items-center gap-2 font-bold text-gray-900">
              <IconGlobe size={15} className="text-blue-700" />
              연동 SNS 채널
            </h3>
            <LinkButton href="/creator/social" size="sm" variant="ghost">관리</LinkButton>
          </div>
          {mySocials.length > 0 ? (
            <div className="space-y-3">
              {mySocials.map((s) => {
                const platformColors: Record<string, string> = {
                  youtube: "bg-red-50 text-red-700 border-red-500/20",
                  instagram: "bg-pink-50 text-pink-700 border-pink-500/20",
                  tiktok: "bg-white text-gray-600 border-gray-200",
                };
                const platformLabels: Record<string, string> = {
                  youtube: "YouTube", instagram: "Instagram", tiktok: "TikTok",
                };
                return (
                  <div key={s.id} className="flex items-center gap-3">
                    <div className={`shrink-0 rounded-lg border px-2 py-1 text-xs font-bold ${platformColors[s.platform] ?? "bg-white text-gray-600 border-gray-200"}`}>
                      {platformLabels[s.platform] ?? s.platform}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="truncate text-sm font-semibold text-gray-900">{s.account_name}</div>
                      <div className="text-xs text-gray-500">팔로워 {s.follower_count.toLocaleString("ko-KR")}명</div>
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
              <p className="text-sm text-gray-500 mb-3">등록된 SNS 채널이 없습니다.</p>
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
            <h3 className="flex items-center gap-2 font-bold text-gray-900">
              <IconTrendingUp size={15} className="text-accent-600" />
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
                  <div className="text-sm text-gray-600">{p.bank_name} · {p.account_holder}</div>
                  <div className="text-xs text-gray-500">{daysAgo(p.requested_at)}</div>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-gray-900">{formatKRW(p.amount)}</div>
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${toneClass[statusTone(p.status)]}`}>
                    {payoutLabel(p.status)}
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
          reward={partnerReward(db.settings)}
          referralCode={user.referral_code}
          referredCount={referredCount}
          referralEarnings={referralEarnings}
        />
      )}
    </div>
  );
}
