import Link from "next/link";
import { MediaImage } from "@/components/media-image";
import { SubmitButton } from "@/components/form";
import { Badge, EmptyState, PageHeader } from "@/components/ui";
import { updateMyOrderAction } from "@/lib/actions/order-actions";
import { requireBuyer } from "@/lib/auth";
import { formatDateTime } from "@/lib/date";
import { getDb } from "@/lib/db";
import { formatPoint } from "@/lib/money";
import { ORDER_STATUS_LABELS, type OrderStatus } from "@/lib/schema";

const tone: Record<OrderStatus, "yellow" | "blue" | "purple" | "green" | "gray"> = {
  paid: "yellow", preparing: "blue", shipped: "purple", delivered: "green", cancelled: "gray",
};

export default async function BuyerOrdersPage() {
  const user = await requireBuyer();
  const orders = getDb().product_orders.filter((o) => o.buyer_id === user.id).sort((a, b) => b.ordered_at.localeCompare(a.ordered_at));
  return (
    <section className="max-w-3xl">
      <PageHeader title="상품 주문 내역" description="라이브 방송에서 구매한 상품과 배송 상태를 확인하세요." />
      {orders.length === 0 ? (
        <EmptyState title="주문한 상품이 없습니다" action={<Link href="/live-market" className="text-sm font-semibold text-accent-700">라이브 마켓 보기</Link>} />
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <article key={o.id} className="flex gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm">
              <MediaImage product src={o.product_image} alt="" className="h-20 w-20 shrink-0 rounded-xl object-cover" />
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="font-semibold text-gray-900">{o.product_name}</h2>
                  <Badge tone={tone[o.status]}>{ORDER_STATUS_LABELS[o.status]}</Badge>
                </div>
                <p className="mt-1 text-xs text-gray-500">{o.option && `${o.option} · `}{o.quantity}개 · {formatDateTime(o.ordered_at)}</p>
                <p className="mt-1 font-bold text-accent-600">{formatPoint(o.amount + (o.shipping_fee ?? 0))}<span className="ml-1 text-xs font-normal text-gray-500">{o.shipping_fee ? `배송비 ${formatPoint(o.shipping_fee)} 포함` : "무료배송"}</span></p>
                <p className="mt-2 break-words text-xs text-gray-500">주문번호 {o.order_no}<br />{o.buyer_name} · {o.address}</p>
                {o.tracking_no && <p className="mt-1 text-xs text-gray-700">{o.courier} {o.tracking_no}</p>}
                {(o.status === "paid" || o.status === "shipped") && (
                  <form action={updateMyOrderAction} className="mt-3">
                    <input type="hidden" name="order_id" value={o.id} />
                    <input type="hidden" name="status" value={o.status === "paid" ? "cancelled" : "delivered"} />
                    <SubmitButton size="sm" variant="outline">{o.status === "paid" ? "주문 취소" : "받았어요"}</SubmitButton>
                  </form>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
