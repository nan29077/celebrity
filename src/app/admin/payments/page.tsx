import { formatStamp } from "@/lib/date";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, Table, Td, StatusBadge, EmptyState } from "@/components/ui";
import { formatKRW } from "@/lib/money";
import { approveDepositAction } from "@/lib/actions/payment-actions";
import { RefundButton } from "@/components/refund-button";
import { refundBlocked } from "@/lib/payment/refund";
import { SubmitButton } from "@/components/form";
import { hasCheckout, pgReview } from "@/lib/payment/provider";
import { nameOf } from "@/lib/queries";
import { PAYMENT_TYPE_LABELS } from "@/lib/labels";
import { AdminFilters } from "../filters";
import { AdminSearch, matches, searchText } from "../search";

const PROVIDERS: Record<string, string> = {
  mock: "테스트", toss: "토스페이먼츠", manual: "계좌 입금",
  mock_virtual_account: "테스트 가상계좌", mock_gift_card: "테스트 상품권",
  "va:mock": "테스트 가상계좌", "va:manual": "계좌 입금", "gift_card:mock": "테스트 상품권",
};

const REFUND_NOTICE: Record<string, string> = {
  point_charge: "충전한 포인트를 회수합니다. 계좌로 받은 돈은 직접 돌려주셔야 합니다.",
  partner_fee: "파트너 자격을 해지하고 이 결제로 생긴 추천 수당을 회수합니다. 계좌로 받은 돈은 직접 돌려주셔야 합니다.",
  signup_fee: "계정이 가입비 결제 대기 상태로 돌아가고 추천 수당을 회수합니다. 계좌로 받은 돈은 직접 돌려주셔야 합니다.",
  subscription: "구독 기간에서 30일을 뺍니다. 계좌로 받은 돈은 직접 돌려주셔야 합니다.",
};

const TABS = [
  { key: "all", label: "전체" },
  { key: "pending", label: "결제 대기" },
  { key: "paid", label: "결제 완료" },
  { key: "refunded", label: "환불" },
  { key: "closed", label: "실패·취소" },
];

/** 결제와 영상 구매는 상태 이름이 달라 같은 묶음으로 맞춘다. */
const tabOf = (status: string) => (status === "completed" ? "paid" : ["pending", "paid", "refunded"].includes(status) ? status : "closed");

export default async function AdminPaymentsPage(props: { searchParams: Promise<{ status?: string; q?: string | string[] }> }) {
  await requireAdmin();
  const searchParams = await props.searchParams;
  const query = searchText(searchParams.q);
  const tab = TABS.find((t) => t.key === searchParams.status)?.key ?? "all";
  const db = getDb();
  const member = (id: string) => db.profiles.find((p) => p.id === id);
  const foundPayments = db.payments
    .filter((p) => matches(query, member(p.user_id)?.name, member(p.user_id)?.email, PAYMENT_TYPE_LABELS[p.payment_type]))
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const foundPurchases = [
    ...(db.shorts_market_purchases ?? []).map((p) => ({ ...p, kind: "숏폼", title: db.shorts_market_items.find((i) => i.id === p.item_id)?.title })),
    ...db.video_purchases.filter((p) => p.paid_from).map((p) => ({ ...p, kind: "독점 영상", title: db.videos.find((v) => v.id === p.video_id)?.title })),
  ].filter((p) => matches(query, member(p.buyer_id)?.name, member(p.buyer_id)?.email, p.title))
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  const inTab = (key: string) => (row: { status: string }) => key === "all" || tabOf(row.status) === key;
  const payments = foundPayments.filter(inTab(tab));
  const purchases = foundPurchases.filter(inTab(tab));
  const filtered = tab !== "all" || !!query;
  return (
    <div>
      <PageHeader title="결제 내역 관리" description="전체 결제 내역입니다. 회원이 계좌로 입금했다면 입금 확인을 눌러 결제를 완료하세요." />
      <div className="mb-6 space-y-3">
        <AdminFilters label="결제 상태" options={TABS.map((t) => ({
          label: t.label, count: foundPayments.filter(inTab(t.key)).length + foundPurchases.filter(inTab(t.key)).length, active: t.key === tab,
          href: `/admin/payments?${new URLSearchParams({ status: t.key, ...(query && { q: query }) })}`,
        }))} />
        <AdminSearch path="/admin/payments" query={query} placeholder="회원 이름, 이메일, 결제 유형, 영상" keep={{ status: tab }} />
      </div>

      <h2 className="mb-3 text-lg font-bold text-gray-900">결제 내역 ({payments.length})</h2>
      {payments.length === 0 ? (
        <EmptyState title={filtered ? "조건에 맞는 결제가 없습니다" : "결제 내역이 없습니다"} />
      ) : (
        <Table columns={["회원", "유형", "금액", "상태", "결제 수단", "일시", "처리"]}>
          {payments.map((p) => (
            <tr key={p.id}>
              <Td>{nameOf(db, p.user_id)}</Td>
              <Td>{PAYMENT_TYPE_LABELS[p.payment_type] ?? p.payment_type}</Td>
              <Td>{formatKRW(p.amount)}</Td>
              <Td><StatusBadge status={p.status} /></Td>
              <Td className="text-gray-500">{PROVIDERS[p.provider] ?? p.provider}</Td>
              <Td className="text-xs text-gray-500">{formatStamp(p.created_at)}</Td>
              <Td>
                {p.status === "pending" && hasCheckout(p) && !pgReview() && (
                  <form action={approveDepositAction}>
                    <input type="hidden" name="payment_id" value={p.id} />
                    <SubmitButton size="sm" variant="outline">입금 확인</SubmitButton>
                  </form>
                )}
                {p.status === "paid" && !refundBlocked(db, p) && (
                  <RefundButton kind="payment" id={p.id} title={`${nameOf(db, p.user_id)} · ${PAYMENT_TYPE_LABELS[p.payment_type] ?? p.payment_type} · ${formatKRW(p.amount)}`}
                    notice={REFUND_NOTICE[p.payment_type] ?? "결제로 생긴 혜택을 함께 취소합니다."} />
                )}
                {p.status === "refunded" && <span className="text-xs text-gray-500">{String(p.metadata_json.refund_reason ?? "")}</span>}
              </Td>
            </tr>
          ))}
        </Table>
      )}

      <h2 className="mb-3 mt-10 text-lg font-bold text-gray-900">영상 구매 내역 ({purchases.length})</h2>
      {purchases.length === 0 ? <EmptyState title={filtered ? "조건에 맞는 구매가 없습니다" : "포인트로 산 영상이 없습니다"} /> : (
        <Table columns={["구매자", "종류", "영상", "금액", "상태", "받은 횟수", "일시", "처리"]}>
          {purchases.map((p) => (
            <tr key={p.id}>
              <Td>{nameOf(db, p.buyer_id)}</Td>
              <Td>{p.kind}</Td>
              <Td>{p.title ?? "삭제된 영상"}</Td>
              <Td>{formatKRW(p.amount)}</Td>
              <Td><StatusBadge status={p.status} /></Td>
              <Td>{p.download_count ?? 0}회</Td>
              <Td className="text-xs text-gray-500">{formatStamp(p.created_at)}</Td>
              <Td>
                {p.status === "completed" && (
                  <RefundButton kind="market" id={p.id} title={`${p.title ?? "영상"} · ${formatKRW(p.amount)}`}
                    notice="낸 포인트와 할인 잔액을 돌려주고 크리에이터 수익에서 같은 만큼 뺍니다. 구매자는 원본을 더 받을 수 없습니다. 이미 받아 간 독점 영상은 다시 판매하지 않고 숨깁니다." />
                )}
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
