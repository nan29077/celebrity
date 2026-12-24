import { requirePartner } from "@/lib/auth";
import { formatDate, formatStamp } from "@/lib/date";
import { getDb } from "@/lib/db";
import { Card, PageHeader, StatCard, Table, Td, PayoutBadge, EmptyState, Badge } from "@/components/ui";
import { formatKRW } from "@/lib/money";
import { WALLET_TX_TYPE_LABELS } from "@/lib/labels";
import { isPurchase, walletTxLabel } from "@/lib/queries";
import { minPayout, payoutTax } from "@/lib/payout";
import { PayoutForm } from "@/components/forms/payout-form";

const TX_TYPES = Object.entries(WALLET_TX_TYPE_LABELS).filter(([k]) => k !== "payout" && k !== "advertiser_commission");

export default async function CreatorWalletPage(
  props: {
    searchParams?: Promise<{ type?: string; sort?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const user = await requirePartner();
  const db = getDb();
  const w = db.wallets.find((x) => x.user_id === user.id) ?? {
    pending_balance: 0,
    available_balance: 0,
    paid_balance: 0,
  };

  const typeFilter = searchParams?.type ?? "";
  const sortOrder = searchParams?.sort ?? "desc";

  let txs = db.wallet_transactions
    .filter((t) => t.user_id === user.id)
    .filter((t) => !typeFilter || (isPurchase(t) ? "market_purchase" : t.type) === typeFilter);

  txs = [...txs].sort((a, b) => {
    const cmp = a.created_at < b.created_at ? -1 : 1;
    return sortOrder === "asc" ? cmp : -cmp;
  });

  const payouts = db.payout_requests
    .filter((p) => p.user_id === user.id)
    .sort((a, b) => (a.requested_at < b.requested_at ? 1 : -1));

  return (
    <div className="space-y-6">
      <PageHeader title="수익·출금" description="영상 판매, 캠페인, 상품 수수료, 추천 수당을 한곳에서 확인하고 출금을 신청합니다." />

      <div className="grid gap-3 sm:grid-cols-3">
        <StatCard label="지급 대기" value={formatKRW(w.pending_balance)} accent="yellow" />
        <StatCard label="지급 가능" value={formatKRW(w.available_balance)} accent="purple" />
        <StatCard label="지급 완료" value={formatKRW(w.paid_balance)} accent="gray" />
      </div>

      <Card>
        <h2 className="mb-3 text-base font-bold text-gray-900">출금 신청</h2>
        {w.available_balance >= minPayout(db.settings)
          ? <PayoutForm available={w.available_balance} minimum={minPayout(db.settings)} />
          : <p className="text-sm text-gray-600">출금 가능 금액이 {formatKRW(minPayout(db.settings))} 이상이면 신청할 수 있습니다.</p>}
      </Card>

      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-bold text-gray-900">정산 내역</h2>
          <form className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
            <select
              name="type"
              aria-label="정산 유형"
              defaultValue={typeFilter}
              className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm text-gray-900 focus:border-accent-400 focus:outline-none"
            >
              <option value="">전체 유형</option>
              {TX_TYPES.map(([k, v]) => (
                <option key={k} value={k}>{v}</option>
              ))}
              <option value="payout">출금</option>
            </select>
            <select
              name="sort"
              aria-label="정렬 순서"
              defaultValue={sortOrder}
              className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-sm text-gray-900 focus:border-accent-400 focus:outline-none"
            >
              <option value="desc">최신순</option>
              <option value="asc">오래된순</option>
            </select>
            <button
              type="submit"
              className="brand-primary min-h-11 px-4 py-1.5 text-sm"
            >
              적용
            </button>
            {(typeFilter || sortOrder !== "desc") && (
              <a
                href="/creator/wallet"
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-gray-200 px-3 py-1.5 text-sm text-gray-500 hover:text-accent-700 transition"
              >
                초기화
              </a>
            )}
          </form>
        </div>

        {txs.length === 0 ? (
          <EmptyState title="정산 내역이 없습니다" />
        ) : (
          <Table columns={["유형", "금액", "상태", "메모", "일시"]}>
            {txs.map((t) => (
              <tr key={t.id}>
                <Td>
                  <Badge tone={t.type === "signup_referral" ? "yellow" : t.type === "payout" ? "red" : "purple"}>
                    {walletTxLabel(t)}
                  </Badge>
                </Td>
                <Td className={t.amount >= 0 ? "text-green-700" : "text-red-700"}>
                  {t.amount >= 0 ? "+" : ""}{formatKRW(t.amount)}
                </Td>
                <Td><PayoutBadge status={t.status} /></Td>
                <Td className="text-gray-600">{t.memo ?? "-"}</Td>
                <Td className="text-xs text-gray-500">{formatStamp(t.created_at)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      {payouts.length > 0 && (
        <Card>
          <h2 className="mb-3 text-base font-bold text-gray-900">출금 신청 내역</h2>
          <Table columns={["신청 금액", "실제 입금액", "계좌", "상태", "신청일"]}>
            {payouts.map((p) => (
              <tr key={p.id}>
                <Td>{formatKRW(p.amount)}</Td>
                <Td className="font-semibold">{formatKRW(payoutTax(p)?.net ?? p.amount)}</Td>
                <Td className="text-xs text-gray-600">{p.bank_name} {p.bank_account_number}</Td>
                <Td><PayoutBadge status={p.status} />{p.status === "rejected" && p.admin_memo && <span className="mt-1 block whitespace-normal text-xs text-red-700">사유: {p.admin_memo}</span>}</Td>
                <Td className="text-xs text-gray-500">{formatDate(p.requested_at)}</Td>
              </tr>
            ))}
          </Table>
        </Card>
      )}
    </div>
  );
}
