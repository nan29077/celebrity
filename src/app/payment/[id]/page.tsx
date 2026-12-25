import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Card, LinkButton } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { retryPaymentAction } from "@/lib/actions/payment-actions";
import { Checkout } from "@/components/checkout";
import { hasCheckout } from "@/lib/payment/provider";
import { PAYMENT_TYPE_LABELS } from "@/lib/labels";
import { IconCheckCircle } from "@/components/icons";

function IconXCircle({ size = 24, className, strokeWidth = 2 }: { size?: number; className?: string; strokeWidth?: number }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" className={className}>
      <circle cx="12" cy="12" r="10"/>
      <line x1="15" y1="9" x2="9" y2="15"/>
      <line x1="9" y1="9" x2="15" y2="15"/>
    </svg>
  );
}

export default async function CheckoutPage(
  props: {
    params: Promise<{ id: string }>;
    searchParams: Promise<{ next?: string; error?: string; message?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const params = await props.params;
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const db = getDb();
  const payment = db.payments.find((p) => p.id === params.id);
  // 외부 주소로 보내지 않도록 앱 안의 경로만 허용한다.
  const next = /^\/(?![\/\\])/.test(searchParams.next ?? "") ? searchParams.next! : "/";

  if (!payment || payment.user_id !== user.id || !hasCheckout(payment)) {
    return (
      <div className="mt-5 grid gap-4">
        <Card className="text-center text-sm text-gray-500">결제 정보를 찾을 수 없습니다.</Card>
      </div>
    );
  }

  const orderName = String(payment.metadata_json.product_name || PAYMENT_TYPE_LABELS[payment.payment_type] || "결제");

  return (
    <div className="mt-5 grid gap-4">
      <h1 className="text-center text-2xl font-extrabold text-gray-900">{orderName} 결제</h1>

      {payment.status === "pending" && (
        <>
          {/* message는 토스페이먼츠가, error는 승인 처리(confirm)가 붙인다. */}
          {(searchParams.error || searchParams.message) && (
            <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{String(searchParams.error ?? searchParams.message).slice(0, 200)}</p>
          )}
          <Checkout db={db} user={user} payment={payment} orderName={orderName} next={next} />
        </>
      )}

      {payment.status === "paid" && (
        <Card className="text-center">
          <IconCheckCircle size={48} className="text-green-500 mx-auto" strokeWidth={1.5} />
          <h2 className="mt-3 text-lg font-bold">결제가 완료되었습니다!</h2>
          <div className="mt-5">
            <LinkButton href={next} className="w-full">계속하기</LinkButton>
          </div>
        </Card>
      )}

      {(payment.status === "cancelled" || payment.status === "refunded") && (
        <Card className="text-center">
          <h2 className="text-lg font-bold">{payment.status === "refunded" ? "환불된 결제입니다." : "취소된 결제입니다."}</h2>
          <p className="mt-1 text-sm text-gray-500">
            {String(payment.metadata_json?.cancel_reason ?? "이 결제는 더 진행할 수 없습니다.")}
          </p>
          <div className="mt-5">
            <LinkButton href={next} className="w-full">돌아가기</LinkButton>
          </div>
        </Card>
      )}

      {payment.status === "failed" && (
        <Card className="text-center">
          <IconXCircle size={48} className="text-red-500 mx-auto" strokeWidth={1.5} />
          <h2 className="mt-3 text-lg font-bold">결제에 실패했습니다.</h2>
          <p className="mt-1 text-sm text-gray-500">다시 시도해 주세요.</p>
          <div className="mt-5">
            <form action={retryPaymentAction}>
              <input type="hidden" name="payment_id" value={payment.id} />
              <SubmitButton className="w-full">다시 시도</SubmitButton>
            </form>
          </div>
        </Card>
      )}
    </div>
  );
}
