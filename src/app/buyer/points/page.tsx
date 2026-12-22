import Link from "next/link";
import { requireBuyer } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatKRW } from "@/lib/money";
import { Brand } from "@/components/brand";

export default function BuyerPoints() {
  const buyer = requireBuyer();
  const db = getDb();
  const wallet = db.buyer_wallets.find(w => w.buyer_id === buyer.id);
  const history = db.buyer_point_transactions.filter(tx => tx.buyer_id === buyer.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-5 py-8 text-white">
      <header className="flex items-center justify-between">
        <Link className="text-xl" href="/"><Brand light /></Link>
        <Link className="text-sm text-white/70" href="/buyer/mypage">마이페이지</Link>
      </header>
      <div className="grid grid-cols-2 gap-4 rounded-2xl bg-white/5 p-6">
        <div>보유 포인트<strong className="block text-xl text-accent-400">{(wallet?.point_balance ?? 0).toLocaleString("ko-KR")}P</strong></div>
        <div id="discount">할인 잔액<strong className="block text-xl">{formatKRW(wallet?.discount_balance ?? 0)}</strong></div>
      </div>
      <h1 className="text-xl font-bold">포인트 내역</h1>
      {history.length === 0 && <p className="text-white/60">포인트 내역이 없습니다.</p>}
      <ul className="divide-y divide-white/10">
        {history.map(tx => (
          <li key={tx.id} className="flex justify-between gap-2 py-4">
            <div>{tx.memo || "포인트 변경"}<p className="text-xs text-white/60">{tx.created_at.slice(0, 10)}</p></div>
            <div className="text-right">{tx.amount.toLocaleString("ko-KR")}P<p className="text-xs text-white/60">잔액 {tx.balance_after.toLocaleString("ko-KR")}P</p></div>
          </li>
        ))}
      </ul>
    </main>
  );
}
