import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, Table, Th, Td, EmptyState, Badge } from "@/components/ui";
import { formatPoint } from "@/lib/money";
import { nameOf } from "@/lib/queries";
import { POINT_TX_TYPE_LABELS } from "@/lib/labels";

export default async function AdminPointsPage() {
  await requireAdmin();
  const db = getDb();
  const txs = [...db.point_transactions].sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  const previous = db.profiles.filter(p => p.role === "advertiser");
  return (
    <div>
      <PageHeader title="포인트 충전/사용 내역" description="캠페인 운영과 이전 거래의 전체 기록입니다." />
      {previous.length > 0 && (
        <details className="mb-4 rounded-2xl border border-gray-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer font-semibold">이전 거래처별 충전·수수료 내역</summary>
          {previous.map(p => {
            const accounts = new Set(db.payments.filter(t => t.user_id === p.id).map(t => t.id));
            const charged = txs.filter(t => t.advertiser_id === p.id && t.type === "charge");
            const commissions = txs.filter(t => t.advertiser_id === p.parent_advertiser_id &&
              t.payment_id && accounts.has(t.payment_id) && t.memo?.includes("수수료 적립"));
            return (
              <details key={p.id} className="mt-3 border-t border-gray-100 pt-3">
                <summary className="cursor-pointer">
                  {p.name}{p.parent_advertiser_id && " · " + nameOf(db, p.parent_advertiser_id)}
                  <span className="ml-2 text-gray-500">충전 {charged.length}건 · 수수료 {formatPoint(commissions.reduce((sum, t) => sum + t.amount, 0))}</span>
                </summary>
                {[...charged, ...commissions].map(t => <p className="mt-2 text-gray-600" key={t.id}>
                  {t.created_at.slice(0,10)} · {t.memo} · {formatPoint(t.amount)}
                </p>)}
              </details>
            );
          })}
        </details>
      )}
      {txs.length === 0 ? (
        <EmptyState title="포인트 내역이 없습니다" />
      ) : (
        <Table>
          <thead>
            <tr><Th>계정</Th><Th>유형</Th><Th>변동</Th><Th>잔액</Th><Th>메모</Th><Th>일시</Th></tr>
          </thead>
          <tbody>
            {txs.map((t) => (
              <tr key={t.id}>
                <Td>{nameOf(db, t.advertiser_id)}</Td>
                <Td><Badge tone={t.amount >= 0 ? "green" : "yellow"}>{POINT_TX_TYPE_LABELS[t.type]}</Badge></Td>
                <Td className={t.amount >= 0 ? "text-green-600" : "text-red-500"}>
                  {t.amount >= 0 ? "+" : ""}{formatPoint(t.amount)}
                </Td>
                <Td>{formatPoint(t.balance_after)}</Td>
                <Td className="text-gray-500">{t.memo ?? "-"}</Td>
                <Td className="text-xs text-gray-500">{t.created_at.slice(0, 16).replace("T", " ")}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );
}
