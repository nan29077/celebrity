import { Card, LinkButton } from "@/components/ui";
import { MockCheckout } from "@/components/mock-checkout";
import { TossCheckout } from "@/components/toss-checkout";
import { MembershipCheckout } from "@/components/membership-checkout";
import { getMembershipOptions, membershipDeposit } from "@/lib/payment/membership";
import { formatKRW } from "@/lib/money";
import { paymentMode, pgReview } from "@/lib/payment/provider";
import { getServicePaymentSettings } from "@/lib/service-payment/core";
import type { Database, Payment, Profile } from "@/lib/schema";

/** 서버 설정에 맞는 결제 화면을 고른다. */
export function Checkout({ db, user, payment, orderName, next }: {
  db: Database;
  user: Profile;
  payment: Payment;
  orderName: string;
  next: string;
}) {
  const mode = paymentMode();
  if (!pgReview() && user.role === "buyer" && payment.payment_type === "point_charge" && mode === "mock") {
    return (
      <Card>
        <p className="mb-4 text-sm">포인트 충전 화면에서 충전 수단과 금액을 다시 선택해 주세요.</p>
        <LinkButton className="w-full" href="/buyer/points">포인트 충전으로 이동</LinkButton>
      </Card>
    );
  }
  // 최고관리자의 광고 예산은 회사 내부 금액이라 결제하지 않고 등록한다.
  if (user.role === "admin" && mode !== "mock") return <MockCheckout paymentId={payment.id} amount={payment.amount} orderName={orderName} internal />;
  const { bankEnabled, brands } = getMembershipOptions(db, payment);
  if (bankEnabled || brands.length) {
    return <MembershipCheckout paymentId={payment.id} amount={payment.amount} orderName={orderName} bankEnabled={bankEnabled} brands={brands} deposit={membershipDeposit(payment)} />;
  }
  if (pgReview()) return <Card>현재 이용할 수 있는 결제 수단이 없습니다. 관리자에게 문의해 주세요.</Card>;
  if (mode === "mock") return <MockCheckout paymentId={payment.id} amount={payment.amount} orderName={orderName} />;
  if (mode === "toss") {
    return <TossCheckout clientKey={process.env.CELEBRITY_TOSS_CLIENT_KEY!} paymentId={payment.id} amount={payment.amount} orderName={orderName} next={next} />;
  }
  const { deposit_account_no: account, virtual_account_bank: bank, account_holder: holder } = getServicePaymentSettings(db);
  return (
    <Card>
      <h2 className="text-lg font-bold text-gray-900">{orderName}</h2>
      <p className="mt-1 text-2xl sm:text-3xl font-extrabold text-accent-600">{formatKRW(payment.amount)}</p>
      {account ? (
        <>
          <p className="mt-4 break-keep text-sm text-gray-600">아래 계좌로 입금해 주세요. 관리자가 입금을 확인하면 결제가 완료됩니다.</p>
          <dl className="mt-3 grid gap-3 rounded-xl bg-gray-50 p-3 text-sm [&_dt]:shrink-0 [&_dd]:text-right">
            <div className="flex justify-between gap-3"><dt className="text-gray-500">계좌</dt><dd className="font-bold text-gray-900">{bank} {account}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-gray-500">예금주</dt><dd className="font-bold text-gray-900">{holder}</dd></div>
            <div className="flex justify-between gap-3"><dt className="text-gray-500">입금자명</dt><dd className="font-bold text-gray-900">{user.name}</dd></div>
          </dl>
        </>
      ) : (
        <p className="mt-4 break-keep text-sm text-gray-600">온라인 결제를 준비하고 있습니다. 결제가 필요하면 관리자에게 문의해 주세요.</p>
      )}
    </Card>
  );
}
