import { MediaImage } from "@/components/media-image";
import { SubmitButton } from "@/components/form";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Badge, EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { updateMyOrderAction } from "@/lib/actions/order-actions";
import { requireBuyer } from "@/lib/auth";
import { formatDateTime } from "@/lib/date";
import { getDb } from "@/lib/db";
import { formatKRW, formatPoint } from "@/lib/money";
import { getPointChargeOptions, pendingChargeDetails } from "@/lib/payment/point-charge";
import { PendingLiveOrder } from "./pending";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/schema";

const tone: Record<OrderStatus, "yellow" | "blue" | "purple" | "green" | "gray"> = {
  paid: "yellow", preparing: "blue", shipped: "purple", delivered: "green", cancelled: "gray",
};

export default async function BuyerOrdersPage() {
  const user = await requireBuyer();
  const db = getDb();
  const orders = db.product_orders.filter((o) => o.buyer_id === user.id).sort((a, b) => b.ordered_at.localeCompare(a.ordered_at));
  const options = getPointChargeOptions(db, user.id);
  const payments = db.payments.filter(p => p.user_id === user.id && p.payment_type === "live_product");
  const deposits = options.enabled ? payments.filter(p => p.status === "pending" && p.provider === "mock_virtual_account") : [];
  return (
    <section>
      <PageHeader title="상품 주문 내역" description="라이브 방송과 쇼츠에서 구매한 상품과 배송 상태를 확인하세요." />
      {deposits.map(p => {
        const input = p.metadata_json.order_input as { productId?: string } | undefined;
        const name = db.products.find(item => item.id === input?.productId)?.name ?? "라이브 상품";
        return <PendingLiveOrder key={p.id} id={p.id} name={name} pending={pendingChargeDetails(p)} enabled={options.bankEnabled} />;
      })}
      {orders.length === 0 && deposits.length === 0 ? (
        <EmptyState title="주문한 상품이 없습니다" action={<LinkButton href="/live-market">라이브 마켓 보기</LinkButton>} />
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {orders.map((o) => {
            const payment = payments.find(p => p.id === o.payment_id);
            const method = !payment ? "포인트" : payment.provider === "mock_virtual_account" ? "테스트 가상계좌" : "테스트 상품권";
            const format = payment ? formatKRW : formatPoint;
            return (
            <article key={o.id} className="ws-card flex gap-3 border border-gray-200 bg-white p-4 sm:gap-4 sm:p-5">
              <MediaImage product src={o.product_image} alt="" className="h-16 w-16 shrink-0 sm:h-20 sm:w-20 rounded-xl object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between">
                  <h2 className="font-semibold text-gray-900">{o.product_name}</h2>
                  <Badge tone={tone[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                </div>
                <p className="mt-1 text-xs text-gray-500">{o.option && `${o.option} · `}{o.quantity}개 · {formatDateTime(o.ordered_at)}</p>
                <p className="mt-1 font-bold text-accent-600">{format(o.amount + (o.shipping_fee ?? 0))}<span className="ml-1 text-xs font-normal text-gray-500">{o.shipping_fee ? `배송비 ${format(o.shipping_fee)} 포함` : "무료배송"} · {method}{payment?.status === "refunded" && " 환불 완료"}</span></p>
                <p className="mt-2 break-words text-xs text-gray-500">주문번호 {o.order_no}<br />{o.buyer_name} · {o.address}</p>
                {o.tracking_no && <p className="mt-1 text-xs text-gray-700">{o.courier} {o.tracking_no}</p>}
                {o.status === "paid" && (
                  <div className="mt-3">
                    <ConfirmDialog action={updateMyOrderAction} fields={{ order_id: o.id, status: "cancelled" }} label="주문 취소" title="주문 취소" confirm="취소하기"
                      className="min-h-10 px-3 py-1 max-sm:w-full" description={`${o.product_name} 주문을 취소하고 결제한 수단으로 돌려받습니다.`} />
                  </div>
                )}
                {o.status === "shipped" && (
                  <form action={updateMyOrderAction} className="mt-3">
                    <input type="hidden" name="order_id" value={o.id} />
                    <input type="hidden" name="status" value="delivered" />
                    <SubmitButton size="sm" variant="outline" className="max-sm:w-full">받았어요</SubmitButton>
                  </form>
                )}
              </div>
            </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
