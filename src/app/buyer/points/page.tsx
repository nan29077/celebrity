import { requireBuyer } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatStamp } from "@/lib/date";
import { statusLabel, statusTone } from "@/lib/labels";
import type { Database, Payment } from "@/lib/schema";
import { giftCardBrandLabel } from "@/lib/service-payment/catalog";
import { formatKRW, formatPoint } from "@/lib/money";
import { chargeBuyerPointsAction } from "@/lib/actions/point-actions";
import { getPointChargeOptions } from "@/lib/payment/point-charge";
import { hasCheckout, paymentMode, pgReview } from "@/lib/payment/provider";
import { SubmitButton } from "@/components/form";
import { Card, Input, Label, PageHeader, StatCard } from "@/components/ui";
import { Charge } from "./charge";
import { PointHistory, type ChargeRow } from "./history";

const PRESETS = [10000, 30000, 50000, 100000];

const METHODS: Record<string, string> = { bank: "가상계좌", buy: "상품권 구매", pin: "상품권 사용" };
const PROVIDERS: Record<string, string> = { toss: "토스페이먼츠", manual: "계좌이체", mock_virtual_account: "가상계좌", mock_gift_card: "상품권" };

function chargeRow(db: Database, p: Payment): ChargeRow {
  const method = String(p.metadata_json.charge_method ?? "");
  const gift = method === "buy" || method === "pin";
  const card = gift ? db.gift_cards?.find(g => g.id === p.metadata_json.gift_card_id) : undefined;
  const due = method === "bank" && typeof p.metadata_json.due_date === "string" ? p.metadata_json.due_date : null;
  const waiting = p.status === "pending";
  const resume = pgReview() && waiting && hasCheckout(p);
  const expired = p.metadata_json.cancel_reason === "expired" || (waiting && !!due && Date.parse(due) <= Date.now());
  return {
    id: p.id,
    date: formatStamp(p.paid_at ?? p.created_at),
    method: resume ? (p.metadata_json.deposit ? "가상계좌" : "결제 수단 선택") :
      METHODS[method] ?? PROVIDERS[p.provider] ?? "테스트 충전",
    resume, gift: gift || p.provider === "mock_gift_card",
    amount: p.amount,
    status: expired ? "기한 만료" : resume && !p.metadata_json.deposit ? "결제 대기" : waiting ? "입금 대기" : p.status === "paid" ? "충전 완료" : statusLabel(p.status),
    tone: expired ? "gray" : statusTone(p.status),
    note: card ? `${giftCardBrandLabel(card.brand)} (PIN: ${card.pin_masked})` : waiting && due && !expired ? `입금 기한 ${formatStamp(due)}` : "-",
  };
}

export default async function BuyerPoints(props: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await props.searchParams;
  const buyer = await requireBuyer();
  const db = getDb();
  const options = getPointChargeOptions(db, buyer.id);
  const wallet = db.buyer_wallets.find(w => w.buyer_id === buyer.id);
  const points = db.buyer_point_transactions.filter(tx => tx.buyer_id === buyer.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(tx => ({ id: tx.id, date: formatStamp(tx.created_at), memo: tx.memo || "포인트 변경", amount: tx.amount, balance: tx.balance_after }));
  const charges = db.payments.filter(p => p.user_id === buyer.id && p.payment_type === "point_charge")
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map(p => chargeRow(db, p));
  return (
    <section className="space-y-6">
      <PageHeader title="포인트 충전·내역" description="보유 포인트와 할인 잔액, 사용 내역을 확인하세요." />
      <div id="discount" className="grid grid-cols-2 gap-3 sm:gap-4">
        <StatCard label="보유 포인트" value={formatPoint(wallet?.point_balance ?? 0)} accent="pink" />
        <StatCard label="할인 잔액" value={formatKRW(wallet?.discount_balance ?? 0)} accent="yellow" />
      </div>
      {options.enabled ? <Charge options={options} /> : (
        <Card>
          <h2 className="mb-1 text-lg font-bold">포인트 충전</h2>
          <p className="mb-5 text-sm text-gray-600">1P는 1원입니다. 숏폼 구매와 맞춤 의뢰에 쓸 수 있어요.</p>
          <PaymentForm error={error} />
        </Card>
      )}
      <PointHistory charges={charges} points={points} />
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
