import { requireAdmin } from "@/lib/auth";
import { ResetLink } from "./_reset-link";
import { notFound } from "next/navigation";
import { formatDate } from "@/lib/date";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { GrantDiscount } from "./_grant-discount";
import { PageHeader, Card, StatCard, LinkButton } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ROLE_LABELS, ADVERTISER_TYPE_LABELS, PLATFORM_LABELS, SOCIAL_PLATFORM_LABELS } from "@/lib/schema";
import { formatKRW, formatPoint } from "@/lib/money";
import { walletTxLabel } from "@/lib/queries";
import { payoutLabel, statusLabel, statusTone, POINT_TX_TYPE_LABELS, CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import { setMemberStatusAction, verifyChannelAction } from "@/lib/actions/admin-actions";
import { SERVICE_ORDER_STATUS_LABELS, SERVICE_PAYMENT_METHOD_LABELS } from "@/lib/service-payment/catalog";
import {
  IconUsers, IconFilm, IconMegaphone, IconDollarSign,
  IconCreditCard, IconGlobe, IconBuilding,
  IconCalendar, IconMail,
} from "@/components/icons";

const tone: Record<string, string> = {
  gray:   "bg-gray-100 text-gray-600",
  green:  "bg-green-100 text-green-700",
  yellow: "bg-yellow-100 text-yellow-700",
  red:    "bg-red-100 text-red-700",
  blue:   "bg-blue-100 text-blue-700",
  purple: "bg-purple-100 text-purple-700",
};

export default async function MemberDetailPage(
  props: {
    params: Promise<{ id: string }>;
  }
) {
  await requireAdmin();
  const params = await props.params;
  const db = getDb();
  const member = db.profiles.find((p) => p.id === params.id && p.role !== "admin");
  if (!member) notFound();

  const wallet     = db.wallets.find((w) => w.user_id === member.id);
  const pointWallet = db.point_wallets.find((pw) => pw.advertiser_id === member.id);
  const recentTx   = [...db.wallet_transactions]
    .filter((t) => t.user_id === member.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 8);
  const recentPt   = [...db.point_transactions]
    .filter((t) => t.advertiser_id === member.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 8);
  const videos     = db.videos.filter((v) => v.creator_id === member.id);
  const socials    = db.social_accounts.filter((s) => s.creator_id === member.id);
  const channels   = [
    ...socials.map((s) => ({ id: s.id, platform: SOCIAL_PLATFORM_LABELS[s.platform], name: s.account_name, url: s.channel_url, followers: s.follower_count, status: s.verified_status })),
    ...db.creator_youtube_channels.filter((c) => c.creator_id === member.id)
      .map((c) => ({ id: c.id, platform: "숏폼 운영 채널", name: c.channel_name, url: c.channel_url, followers: c.subscriber_count, status: c.verified_status })),
  ];
  const payouts    = db.payout_requests.filter((r) => r.user_id === member.id);
  const campaigns  = db.ad_campaigns.filter((c) => c.advertiser_id === member.id);
  const referrer   = member.referred_by_user_id
    ? db.profiles.find((p) => p.id === member.referred_by_user_id)
    : null;
  const referrals  = db.referral_relations.filter((r) => r.referrer_id === member.id && r.referral_type === "signup");
  // 서비스 이용대금 결제
  const svcOrders  = [...(db.service_orders ?? [])]
    .filter((o) => o.user_id === member.id)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const svcPaid    = svcOrders.filter((o) => o.status === "paid").reduce((sum, o) => sum + o.total_amount, 0);
  const svcAwaiting = svcOrders.filter((o) => o.status === "awaiting_deposit");
  const svcVa      = (db.user_virtual_accounts ?? []).find((v) => v.user_id === member.id && v.status === "active");
  const svcGiftBal = (db.gift_cards ?? []).filter((g) => g.owner_id === member.id && g.status === "active").reduce((sum, g) => sum + g.balance, 0);

  const now = new Date();
  function ago(iso: string) {
    const diff = now.getTime() - new Date(iso).getTime();
    const d = Math.floor(diff / 86400000);
    return d === 0 ? "오늘" : d === 1 ? "어제" : `${d}일 전`;
  }

  const buyerWallet = db.buyer_wallets.find((w) => w.buyer_id === member.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={member.name}
        action={<LinkButton href="/admin/members" variant="outline" size="sm">회원 목록</LinkButton>}
        description={`${ROLE_LABELS[member.role]}${member.advertiser_type ? ` · ${ADVERTISER_TYPE_LABELS[member.advertiser_type]}` : ""} · 가입일 ${formatDate(member.created_at)}`}
      />

      {/* 프로필 카드 */}
      <Card>
        <div className="grid grid-cols-[auto_1fr] items-start gap-3 sm:gap-5 md:grid-cols-[auto_1fr_auto]">
          <div className="flex h-11 w-11 sm:h-16 sm:w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-accent-600 text-2xl font-extrabold text-white">
            {member.name.slice(0, 1)}
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-extrabold text-gray-900">{member.name}</h2>
              <span className={`rounded-full px-3 py-0.5 text-sm font-semibold ${tone[statusTone(member.status)]}`}>
                {statusLabel(member.status)}
              </span>
              <span className="rounded-full bg-purple-50 px-3 py-0.5 text-sm font-semibold text-purple-700">
                {ROLE_LABELS[member.role]}
              </span>
            </div>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm text-gray-500">
              <span className="flex items-center gap-1.5"><IconMail size={13} />{member.email}{member.email_verified_at && <span className="text-xs text-green-700">확인됨</span>}</span>
              {member.phone && <span>{member.phone}</span>}
              <span className="flex items-center gap-1.5"><IconCalendar size={13} />가입 {formatDate(member.created_at)}</span>
              {referrer && (
                <span className="flex items-center gap-1.5">
                  <IconUsers size={13} />
                  추천인: <Link href={`/admin/members/${referrer.id}`} className="text-accent-600 hover:underline">{referrer.name}</Link>
                </span>
              )}
              {referrals.length > 0 && (
                <span className="flex items-center gap-1.5"><IconUsers size={13} />추천한 회원: {referrals.length}명</span>
              )}
            </div>
            <div className="mt-2">
              <span className="w-fit rounded-lg bg-gray-100 px-2 py-0.5 font-mono text-xs text-gray-500">
                추천코드 {member.referral_code}
              </span>
            </div>
          </div>
          {/* 상태 변경 */}
          <div className="col-span-2 flex flex-wrap justify-end gap-2 md:col-span-1">
            {member.status !== "active" && (
              <form action={setMemberStatusAction}>
                <input type="hidden" name="id" value={member.id} />
                <input type="hidden" name="status" value="active" />
                <SubmitButton size="sm" variant="outline">계정 활성화</SubmitButton>
              </form>
            )}
            {member.status !== "suspended" && (
              <ConfirmDialog action={setMemberStatusAction} fields={{ id: member.id, status: "suspended" }}
                label="계정 정지" title="회원 정지" confirm="정지하기" className="min-h-10 px-3 py-1"
                description={`${member.name}님은 바로 로그인할 수 없고, 등록한 영상과 방송도 마켓에서 숨겨집니다. 다시 활성화하면 원래대로 돌아옵니다.`} />
            )}
          </div>
        </div>
        {(member.status === "active" || member.status === "pending") && member.role !== "advertiser" && <ResetLink userId={member.id} />}
      </Card>

      {/* 서비스 이용대금 결제 */}
      {member.role === "creator" && (
        <Card>
          <div className="mb-4 flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 font-bold text-gray-900">
              <IconCreditCard size={15} className="text-accent-600" />
              서비스 이용대금 결제 ({svcOrders.length}건)
            </h3>
            <Link href={`/admin/service-payments?q=${encodeURIComponent(member.email)}`} className="inline-flex min-h-11 items-center text-sm font-semibold text-accent-700 hover:underline">관리 페이지에서 보기 →</Link>
          </div>
          <div className="mb-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
            <div><div className="text-xs text-gray-500">누적 결제</div><div className="font-bold text-gray-800">{formatKRW(svcPaid)}</div></div>
            <div><div className="text-xs text-gray-500">입금 대기</div><div className="font-bold text-gray-800">{svcAwaiting.length}건 · {formatKRW(svcAwaiting.reduce((s, o) => s + o.total_amount, 0))}</div></div>
            <div><div className="text-xs text-gray-500">보유 상품권 잔액</div><div className="font-bold text-gray-800">{formatKRW(svcGiftBal)}</div></div>
            <div><div className="text-xs text-gray-500">전용 가상계좌</div><div className="font-mono text-xs font-bold text-gray-800">{svcVa ? `${svcVa.bank_name} ${svcVa.account_no}` : "미발급"}</div></div>
          </div>
          {svcOrders.length > 0 ? (
            <div className="space-y-2">
              {svcOrders.slice(0, 5).map((o) => {
                const st = SERVICE_ORDER_STATUS_LABELS[o.status] ?? { label: o.status, tone: "gray" };
                return (
                  <div key={o.id} className="flex items-center gap-3 text-sm">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-gray-700">{o.items[0]?.service_name}{o.items.length > 1 ? ` 외 ${o.items.length - 1}건` : ""}</div>
                      <div className="text-xs text-gray-500">{o.order_no} · {SERVICE_PAYMENT_METHOD_LABELS[o.method] ?? o.method} · {ago(o.created_at)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-gray-800">{o.total_amount ? formatKRW(o.total_amount) : "-"}</div>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone[st.tone]}`}>{st.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : <p className="text-sm text-gray-500">서비스 이용대금 결제 내역이 없습니다.</p>}
        </Card>
      )}

      {member.role === "buyer" && (
        <Card>
          <h3 className="mb-4 font-bold text-gray-900">구매자 지갑</h3>
          <div className="grid grid-cols-2 gap-3">
            <StatCard label="보유 포인트" value={formatPoint(buyerWallet?.point_balance ?? 0)} accent="purple" />
            <StatCard label="할인 잔액" value={formatKRW(buyerWallet?.discount_balance ?? 0)} accent="yellow" />
          </div>
          <GrantDiscount memberId={member.id} />
        </Card>
      )}

      {/* 크리에이터 전용 */}
      {member.role === "creator" && wallet && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 max-[639px]:[&>:last-child]:col-span-2">
            <StatCard label="지급 대기 수익" value={formatKRW(wallet.pending_balance)} accent="yellow" />
            <StatCard label="지급 가능 수익" value={formatKRW(wallet.available_balance)} accent="purple" />
            <StatCard label="지급 완료" value={formatKRW(wallet.paid_balance)} accent="gray" />
          </div>

          {/* 영상 */}
          <Card>
            <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
              <IconFilm size={15} className="text-accent-600" />
              등록 영상 ({videos.length}개)
            </h3>
            {videos.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="ws-records w-full text-sm">
                  <thead className="text-left text-xs text-gray-500 border-b">
                    <tr><th className="pb-2">제목</th><th className="pb-2">플랫폼</th><th className="pb-2">가격</th><th className="pb-2">상태</th><th className="pb-2">등록일</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {videos.map((v) => (
                      <tr key={v.id}>
                        <td data-label="제목" className="py-2 font-medium text-gray-800 lg:max-w-[200px] lg:truncate">{v.title}</td>
                        <td data-label="플랫폼" className="py-2 text-gray-500">{PLATFORM_LABELS[v.platform]}</td>
                        <td data-label="가격" className="py-2 font-semibold text-accent-600">{formatKRW(v.price)}</td>
                        <td data-label="상태" className="py-2">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone[statusTone(v.status)]}`}>
                            {statusLabel(v.status)}
                          </span>
                        </td>
                        <td data-label="등록일" className="py-2 text-xs text-gray-500">{formatDate(v.created_at)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-gray-500">등록된 영상이 없습니다.</p>}
          </Card>

          {/* SNS */}
          {channels.length > 0 && (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
                <IconGlobe size={15} className="text-blue-500" />
                SNS 채널 ({channels.length}개)
              </h3>
              <div className="space-y-2">
                {channels.map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl bg-gray-50 p-3">
                    <span className="rounded-lg bg-gray-100 px-2 py-1 text-xs font-bold text-gray-600">{c.platform}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone[statusTone(c.status)]}`}>{statusLabel(c.status)}</span>
                    <a href={c.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 basis-32 break-all text-sm font-medium text-accent-700 underline">{c.name}</a>
                    <span className="text-xs text-gray-500">팔로워 {c.followers.toLocaleString("ko-KR")}명</span>
                    <form action={verifyChannelAction}>
                      <input type="hidden" name="channel_id" value={c.id} />
                      <input type="hidden" name="verified" value={c.status === "verified" ? "0" : "1"} />
                      <SubmitButton size="sm" variant="outline">{c.status === "verified" ? "인증 해제" : "채널 인증"}</SubmitButton>
                    </form>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* 수익 내역 */}
          {recentTx.length > 0 && (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
                <IconDollarSign size={15} className="text-green-500" />
                최근 수익 내역
              </h3>
              <div className="space-y-2.5">
                {recentTx.map((t) => (
                  <div key={t.id} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="text-sm text-gray-700">{walletTxLabel(t)}</div>
                      <div className="text-xs text-gray-500">{ago(t.created_at)}</div>
                    </div>
                    <span className={`text-sm font-bold ${t.amount >= 0 ? "text-green-600" : "text-red-500"}`}>
                      {t.amount >= 0 ? "+" : ""}{formatKRW(t.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {/* 출금 */}
          {payouts.length > 0 && (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
                <IconCreditCard size={15} className="text-accent-600" />
                출금 신청 내역 ({payouts.length}건)
              </h3>
              <div className="space-y-2.5">
                {payouts.map((p) => (
                  <div key={p.id} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="text-sm text-gray-700">{p.bank_name} {p.bank_account_number}</div>
                      <div className="text-xs text-gray-500">{formatDate(p.requested_at)}</div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-gray-800">{formatKRW(p.amount)}</div>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone[statusTone(p.status)]}`}>
                        {payoutLabel(p.status)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {/* 광고주 전용 */}
      {member.role === "advertiser" && pointWallet && (
        <>
          <div className="grid grid-cols-2 gap-4">
            <StatCard label="포인트 잔액" value={formatPoint(pointWallet.point_balance)} accent="purple" />
            <StatCard label="전체 캠페인" value={`${campaigns.length}건`} accent="pink" />
          </div>

          {campaigns.length > 0 && (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
                <IconMegaphone size={15} className="text-brand-pink" />
                캠페인 내역 ({campaigns.length}건)
              </h3>
              <div className="overflow-x-auto">
                <table className="ws-records w-full text-sm">
                  <thead className="text-left text-xs text-gray-500 border-b">
                    <tr><th className="pb-2">제목</th><th className="pb-2">유형</th><th className="pb-2">금액</th><th className="pb-2">상태</th></tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {campaigns.map((c) => (
                      <tr key={c.id}>
                        <td data-label="제목" className="py-2 font-medium text-gray-800 lg:max-w-[200px] lg:truncate">{c.title}</td>
                        <td data-label="유형" className="py-2 text-gray-500">{CAMPAIGN_TYPE_LABELS[c.campaign_type]}</td>
                        <td data-label="금액" className="py-2 font-semibold text-accent-600">{formatKRW(c.total_cost)}</td>
                        <td data-label="상태" className="py-2">
                          <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${tone[statusTone(c.status)]}`}>
                            {statusLabel(c.status)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {recentPt.length > 0 && (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
                <IconCreditCard size={15} className="text-accent-600" />
                포인트 거래 내역
              </h3>
              <div className="space-y-2.5">
                {recentPt.map((t) => (
                  <div key={t.id} className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="text-sm text-gray-700">{POINT_TX_TYPE_LABELS[t.type] ?? t.type}{t.memo ? ` · ${t.memo}` : ""}</div>
                      <div className="text-xs text-gray-500">{ago(t.created_at)}</div>
                    </div>
                    <span className={`text-sm font-bold ${t.amount > 0 ? "text-green-600" : "text-orange-600"}`}>
                      {t.amount > 0 ? "+" : ""}{formatPoint(t.amount)}
                    </span>
                  </div>
                ))}
              </div>
            </Card>
          )}

          {member.advertiser_type === "execution_company" && (
            <Card>
              <h3 className="mb-4 flex items-center gap-2 font-bold text-gray-900">
                <IconBuilding size={15} className="text-accent-600" />
                이전 하위 계정
              </h3>
              {db.profiles.filter((p) => p.parent_advertiser_id === member.id).map((a) => (
                <Link key={a.id} href={`/admin/members/${a.id}`} className="flex items-center gap-3 rounded-xl p-2 hover:bg-gray-50">
                  <div className="h-7 w-7 shrink-0 flex items-center justify-center rounded-full bg-orange-100 text-xs font-bold text-orange-600">{a.name.slice(0,1)}</div>
                  <div className="flex-1 text-sm font-medium text-gray-800">{a.name}</div>
                  <span className="text-xs text-accent-600 hover:underline">상세보기 →</span>
                </Link>
              ))}
            </Card>
          )}
        </>
      )}

    </div>
  );
}
