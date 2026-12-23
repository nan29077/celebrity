import { requireBuyer } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatDateTime } from "@/lib/date";
import { formatKRW, formatPoint } from "@/lib/money";
import { chargeBuyerPointsAction } from "@/lib/actions/point-actions";
import { getPointChargeOptions } from "@/lib/payment/point-charge";
import { paymentMode } from "@/lib/payment/provider";
import { SubmitButton } from "@/components/form";
import { Card, EmptyState, Input, Label, PageHeader, StatCard } from "@/components/ui";
import { Charge } from "./charge";

const PRESETS = [10000, 30000, 50000, 100000];

export default async function BuyerPoints(props: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await props.searchParams;
  const buyer = await requireBuyer();
  const db = getDb();
  const options = getPointChargeOptions(db, buyer.id);
  const wallet = db.buyer_wallets.find(w => w.buyer_id === buyer.id);
  const history = db.buyer_point_transactions.filter(tx => tx.buyer_id === buyer.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
  return (
    <section className="space-y-6">
      <PageHeader title="포인트 충전·내역" description="보유 포인트와 할인 잔액, 사용 내역을 확인하세요." />
      <div id="discount" className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard label="보유 포인트" value={formatPoint(wallet?.point_balance ?? 0)} accent="pink" />
        <StatCard label="할인 잔액" value={formatKRW(wallet?.discount_balance ?? 0)} accent="yellow" />
      </div>
      <div className="grid min-w-0 items-start gap-5 xl:grid-cols-2">
        <Card>
          <div className="mb-1 flex items-center gap-2">
            <h2 className="text-lg font-bold">포인트 충전</h2>
            {options.enabled && <span className="rounded-full bg-accent-50 px-2.5 py-1 text-xs font-bold text-accent-700">테스트</span>}
          </div>
          <p className="mb-5 text-sm text-gray-600">1P는 1원입니다. 숏폼 구매와 맞춤 의뢰에 쓸 수 있어요.</p>
          {options.enabled ? <Charge options={options} /> : <PaymentForm error={error} />}
        </Card>
        <Card>
          <h2 className="mb-3 text-lg font-bold">포인트 내역</h2>
          {history.length === 0 ? <EmptyState title="포인트 내역이 없습니다." /> : (
            <ul className="divide-y divide-gray-100 text-sm">
              {history.map(tx => (
                <li key={tx.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2 py-4 first:pt-1 last:pb-0">
                  <div className="font-semibold [overflow-wrap:anywhere]">
                    {tx.memo || "포인트 변경"}
                    <p className="mt-1 text-xs font-normal text-gray-600">{formatDateTime(tx.created_at, { dateStyle: "short", timeStyle: "short" })}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <strong className={tx.amount > 0 ? "text-accent-700" : ""}>{tx.amount > 0 ? "+" : ""}{formatPoint(tx.amount)}</strong>
                    <p className="mt-1 text-xs text-gray-600">잔액 {formatPoint(tx.balance_after)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </section>
  );
}

function PaymentForm({ error }: { error?: string }) {
  if (paymentMode() === "mock") {
    return <p className="text-sm text-gray-600">현재 포인트 충전을 이용할 수 없습니다. 테스트 충전은 개발 환경에서만 이용할 수 있습니다.</p>;
  }
  return (
    <>
      {error === "amount" && <p role="alert" className="mb-3 text-sm text-red-700">1,000원 이상 1억 원 이하로 입력해 주세요.</p>}
      <div className="grid grid-cols-2 gap-2">
        {PRESETS.map(amount => (
          <form key={amount} action={chargeBuyerPointsAction}>
            <input type="hidden" name="preset" value={amount} />
            <SubmitButton variant="outline" className="w-full">{formatPoint(amount)}</SubmitButton>
          </form>
        ))}
      </div>
      <form action={chargeBuyerPointsAction} className="mt-4 grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
        <div>
          <Label htmlFor="charge">직접 입력(원)</Label>
          <Input id="charge" type="number" inputMode="numeric" name="custom" min={1000} max={100000000} step={1} required />
        </div>
        <SubmitButton>충전하기</SubmitButton>
      </form>
      <p className="mt-3 text-xs leading-relaxed text-gray-600">가상계좌 입금과 상품권 충전은 테스트 환경에서만 이용할 수 있습니다.</p>
    </>
  );
}
