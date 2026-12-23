import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, Table, Td, StatusBadge, EmptyState } from "@/components/ui";
import { formatKRW } from "@/lib/money";
import { approveDepositAction } from "@/lib/actions/payment-actions";
import { SubmitButton } from "@/components/form";
import { hasCheckout } from "@/lib/payment/provider";
import { nameOf } from "@/lib/queries";
import { PAYMENT_TYPE_LABELS } from "@/lib/labels";

const PROVIDERS: Record<string, string> = {
  mock: "테스트", toss: "토스페이먼츠", manual: "계좌 입금",
  mock_virtual_account: "테스트 가상계좌", mock_gift_card: "테스트 상품권",
};

export default async function AdminPaymentsPage() {
  await requireAdmin();
  const db = getDb();
  const payments = [...db.payments].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  return (
    <div>
      <PageHeader title="결제 내역 관리" description="전체 결제 내역입니다. 회원이 계좌로 입금했다면 입금 확인을 눌러 결제를 완료하세요." />
      {payments.length === 0 ? (
        <EmptyState title="결제 내역이 없습니다" />
      ) : (
        <Table columns={["회원", "유형", "금액", "상태", "결제 수단", "일시", "입금 확인"]}>
          {payments.map((p) => (
            <tr key={p.id}>
              <Td>{nameOf(db, p.user_id)}</Td>
              <Td>{PAYMENT_TYPE_LABELS[p.payment_type] ?? p.payment_type}</Td>
              <Td>{formatKRW(p.amount)}</Td>
              <Td><StatusBadge status={p.status} /></Td>
              <Td className="text-gray-500">{PROVIDERS[p.provider] ?? p.provider}</Td>
              <Td className="text-xs text-gray-500">{p.created_at.slice(0, 16).replace("T", " ")}</Td>
              <Td>
                {p.status === "pending" && hasCheckout(p) && (
                  <form action={approveDepositAction}>
                    <input type="hidden" name="payment_id" value={p.id} />
                    <SubmitButton size="sm" variant="outline">입금 확인</SubmitButton>
                  </form>
                )}
              </Td>
            </tr>
          ))}
        </Table>
      )}
    </div>
  );
}
