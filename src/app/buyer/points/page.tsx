import { requireBuyer } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatKRW } from "@/lib/money";
import { chargeBuyerPointsAction } from "@/lib/actions/point-actions";
import { SubmitButton } from "@/components/form";
import { Card, EmptyState, Input, Label, PageHeader, StatCard } from "@/components/ui";

const PRESETS = [10000, 30000, 50000, 100000];

export default async function BuyerPoints(props: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await props.searchParams;
  const buyer = await requireBuyer();
  const db = getDb();
  const wallet = db.buyer_wallets.find(w => w.buyer_id === buyer.id);
  const history = db.buyer_point_transactions.filter(tx => tx.buyer_id === buyer.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <section className="space-y-6">
      <PageHeader title="포인트 충전·내역" description="보유 포인트와 할인 잔액, 사용 내역을 확인하세요." />
      <div id="discount" className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard label="보유 포인트" value={(wallet?.point_balance ?? 0).toLocaleString("ko-KR") + "P"} accent="pink" />
        <StatCard label="할인 잔액" value={formatKRW(wallet?.discount_balance ?? 0)} accent="yellow" />
      </div>
      <Card>
        <h2 className="mb-3 text-base font-bold">포인트 충전</h2>
        {error === "amount" && <p role="alert" className="mb-3 text-sm text-red-700">1,000원 이상 1억 원 이하로 입력해 주세요.</p>}
        <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          {PRESETS.map((amount) => (
            <form key={amount} action={chargeBuyerPointsAction}>
              <input type="hidden" name="preset" value={amount} />
              <SubmitButton variant="outline" className="w-full">{amount.toLocaleString("ko-KR")}P</SubmitButton>
            </form>
          ))}
        </div>
        <form action={chargeBuyerPointsAction} className="mt-4 grid items-end gap-2 sm:grid-cols-[minmax(0,20rem)_auto] sm:justify-start">
          <div><Label htmlFor="charge">직접 입력(원)</Label><Input id="charge" type="number" inputMode="numeric" name="custom" min={1000} step={1} required /></div>
          <SubmitButton>충전하기</SubmitButton>
        </form>
        <p className="mt-2 text-xs text-gray-600">1P는 1원이며 숏폼 마켓 구매와 맞춤 의뢰에 사용할 수 있습니다.</p>
      </Card>
      {history.length === 0 && <EmptyState title="포인트 내역이 없습니다." />}
      <ul className="divide-y divide-gray-200 rounded-2xl bg-white px-5 text-sm empty:hidden sm:text-base">
        {history.map(tx => (
          <li key={tx.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2 py-4">
            <div>{tx.memo || "포인트 변경"}<p className="text-xs text-gray-600">{tx.created_at.slice(0, 10)}</p></div>
            <div className="text-right">{tx.amount.toLocaleString("ko-KR")}P<p className="text-xs text-gray-600">잔액 {tx.balance_after.toLocaleString("ko-KR")}P</p></div>
          </li>
        ))}
      </ul>
    </section>
  );
}
