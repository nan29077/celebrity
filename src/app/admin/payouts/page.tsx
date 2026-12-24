import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Card, PageHeader, Table, Td, PayoutBadge, EmptyState, Badge } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { ReasonDialog } from "@/components/reason-dialog";
import { formatDate } from "@/lib/date";
import { formatKRW } from "@/lib/money";
import { nameOf } from "@/lib/queries";
import { payoutTax } from "@/lib/payout";
import { ResidentId } from "./_resident-id";
import { WALLET_TX_TYPE_LABELS } from "@/lib/labels";
import { processPayoutAction, releaseWalletTxAction } from "@/lib/actions/admin-actions";

export default async function AdminPayoutsPage() {
  await requireAdmin();
  const db = getDb();
  const payouts = [...db.payout_requests].sort((a, b) => (a.requested_at < b.requested_at ? 1 : -1));
  // 지급가능 처리 대기 중인 pending 수익(추천수당/캠페인 등)
  const pendingRewards = db.wallet_transactions.filter((t) => t.status === "pending");

  return (
    <div className="space-y-6">
      <PageHeader title="정산 / 출금 관리" description="수익 지급가능 전환 및 출금 신청 처리" />

      <Card>
        <h2 className="mb-3 text-base font-bold">지급가능 전환 대기 ({pendingRewards.length})</h2>
        {pendingRewards.length === 0 ? (
          <EmptyState title="대기 중인 수익이 없습니다" />
        ) : (
          <Table columns={["회원", "유형", "금액", "메모", "처리"]}>
            {pendingRewards.map((t) => (
              <tr key={t.id}>
                <Td>{nameOf(db, t.user_id)}</Td>
                <Td><Badge tone="yellow">{WALLET_TX_TYPE_LABELS[t.type]}</Badge></Td>
                <Td>{formatKRW(t.amount)}</Td>
                <Td className="text-gray-500">{t.memo ?? "-"}</Td>
                <Td>
                  {t.type === "product_commission" ? <span className="text-xs text-gray-600">배송이 끝나면 자동 전환</span> : (
                    <form action={releaseWalletTxAction}>
                      <input type="hidden" name="id" value={t.id} />
                      <SubmitButton size="sm">지급가능 처리</SubmitButton>
                    </form>
                  )}
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>

      <Card>
        <h2 className="mb-3 text-base font-bold">출금 신청 ({payouts.length})</h2>
        {payouts.length === 0 ? (
          <EmptyState title="출금 신청이 없습니다" />
        ) : (
          <Table columns={["회원", "신청 금액", "실제 이체액", "계좌", "상태", "처리"]}>
            {payouts.map((p) => (
              <tr key={p.id}>
                <Td>{nameOf(db, p.user_id)}</Td>
                <Td>{formatKRW(p.amount)}</Td>
                <Td>{(() => {
                  const t = payoutTax(p);
                  return t ? <><b>{formatKRW(t.net)}</b><span className="block text-xs text-gray-500">원천징수 {formatKRW(t.tax)}</span></> : formatKRW(p.amount);
                })()}</Td>
                <Td className="text-xs text-gray-500">{p.bank_name} {p.bank_account_number} ({p.account_holder})
                  {p.resident_id_number && <ResidentId payoutId={p.id} />}
                </Td>
                <Td><PayoutBadge status={p.status} /></Td>
                <Td>
                  <div className="flex flex-wrap gap-2">
                    {p.status === "requested" && (
                      <>
                        <form action={processPayoutAction}>
                          <input type="hidden" name="id" value={p.id} />
                          <input type="hidden" name="decision" value="approve" />
                          <SubmitButton size="sm">승인</SubmitButton>
                        </form>
                      </>
                    )}
                    {p.status === "approved" && (
                      <form action={processPayoutAction}>
                        <input type="hidden" name="id" value={p.id} />
                        <input type="hidden" name="decision" value="paid" />
                        <SubmitButton size="sm">지급완료</SubmitButton>
                      </form>
                    )}
                    {(p.status === "requested" || p.status === "approved") && (
                      <ReasonDialog action={processPayoutAction} fields={{ id: p.id, decision: "reject" }} label="반려" title="출금 반려 사유"
                        description="신청 금액은 크리에이터의 지급 가능 수익으로 돌아갑니다." placeholder="예: 예금주 이름이 회원 정보와 다릅니다." confirm="반려하기" className="min-h-10 px-3 py-1" />
                    )}
                    {p.status === "paid" && <span className="text-xs text-gray-600">{p.processed_at ? `${formatDate(p.processed_at)} 지급` : "지급 완료"}</span>}
                    {p.status === "rejected" && p.admin_memo && <span className="whitespace-normal text-xs text-gray-600">사유: {p.admin_memo}</span>}
                  </div>
                </Td>
              </tr>
            ))}
          </Table>
        )}
      </Card>
    </div>
  );
}
