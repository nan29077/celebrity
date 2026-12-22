import { requireBuyer } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatKRW } from "@/lib/money";
import { PageHeader } from "@/components/ui";

export default function BuyerPoints() {
  const buyer = requireBuyer();
  const db = getDb();
  const wallet = db.buyer_wallets.find(w => w.buyer_id === buyer.id);
  const history = db.buyer_point_transactions.filter(tx => tx.buyer_id === buyer.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <section className="space-y-6">
      <PageHeader title="포인트 내역" description="보유 포인트와 할인 잔액, 사용 내역을 확인하세요." />
      <div className="grid grid-cols-2 gap-4 rounded-2xl bg-white p-6">
        <div>보유 포인트<strong className="block text-xl text-accent-700">{(wallet?.point_balance ?? 0).toLocaleString("ko-KR")}P</strong></div>
        <div id="discount">할인 잔액<strong className="block text-xl">{formatKRW(wallet?.discount_balance ?? 0)}</strong></div>
      </div>
      {history.length === 0 && <p className="text-gray-600">포인트 내역이 없습니다.</p>}
      <ul className="rounded-2xl bg-white px-5 divide-y divide-gray-200">
        {history.map(tx => (
          <li key={tx.id} className="flex justify-between gap-2 py-4">
            <div>{tx.memo || "포인트 변경"}<p className="text-xs text-gray-600">{tx.created_at.slice(0, 10)}</p></div>
            <div className="text-right">{tx.amount.toLocaleString("ko-KR")}P<p className="text-xs text-gray-600">잔액 {tx.balance_after.toLocaleString("ko-KR")}P</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
