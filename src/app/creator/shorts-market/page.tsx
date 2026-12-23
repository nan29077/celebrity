import { formatDateKo } from "@/lib/date";
import { Plus } from "lucide-react";
import { MediaImage } from "@/components/media-image";
import { EmptyState, LinkButton, PageHeader } from "@/components/ui";
import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { SaleToggle } from "@/components/shorts-market/sale-toggle";
import { ShortsFileForm } from "@/components/shorts-market/file-form";
import type { ShortsMarketStatus } from "@/lib/schema";

const STATUS_LABELS: Record<ShortsMarketStatus, string> = {
  pending: "심사 중",
  approved: "승인됨",
  rejected: "거절됨",
};
const STATUS_COLORS: Record<ShortsMarketStatus, string> = {
  pending: "bg-yellow-50 text-yellow-700",
  approved: "bg-green-50 text-green-700",
  rejected: "bg-red-50 text-red-700",
};

function formatPrice(n: number) { return n.toLocaleString("ko-KR") + "원"; }

export default async function CreatorShortsMarketPage() {
  const user = await requirePartner();
  const db = getDb();
  const myItems = (db.shorts_market_items ?? [])
    .filter((i) => i.creator_id === user.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const sold = (id: string) => (db.shorts_market_purchases ?? []).filter((p) => p.item_id === id && p.status === "completed").length;
  const wished = (id: string) => (db.buyer_wishlists ?? []).filter((w) => w.video_id === id).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="숏폼 판매"
        description="등록한 숏폼 목록과 승인 현황을 확인하세요."
        action={<LinkButton href="/creator/shorts-market/new"><Plus size={16} />숏폼 등록</LinkButton>}
      />

      <div>
        {myItems.length === 0 ? (
          <EmptyState
            title="아직 등록한 숏폼이 없습니다."
            action={<LinkButton href="/creator/shorts-market/new">첫 숏폼 등록하기</LinkButton>}
          />
        ) : (
          <div className="grid gap-4 xl:grid-cols-2">
            {myItems.map((item) => (
              <div
                key={item.id}
                className="ws-card grid grid-cols-[auto_minmax(0,1fr)] items-start gap-3 border border-gray-200 bg-white p-4 sm:gap-4"
              >
                {/* 썸네일 */}
                <div className="relative h-24 w-16 shrink-0 overflow-hidden rounded-xl bg-gray-100 sm:h-24 sm:w-24">
                  <MediaImage
                    src={item.thumbnail_url}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                  <div className="flex flex-col items-start gap-2 sm:flex-row sm:justify-between">
                    <p className="line-clamp-2 text-sm font-semibold text-gray-900">{item.title}</p>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[item.status]}`}>
                      {item.status === "approved" && item.paused ? "판매 멈춤" : STATUS_LABELS[item.status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-gray-500">
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>{formatPrice(item.price)}</span>
                    <span>·</span>
                    <span>{formatDateKo(item.created_at)}</span>
                  </div>

                  {!item.original_file && (
                    <p className="rounded-lg bg-yellow-50 px-3 py-1.5 text-xs text-yellow-800">원본 파일을 올려야 판매할 수 있습니다.</p>
                  )}

                  {item.status === "rejected" && item.reject_reason && (
                    <p className="rounded-lg bg-red-50 px-3 py-1.5 text-xs text-red-700">
                      거절 사유: {item.reject_reason}
                    </p>
                  )}
                </div>
                <div className="col-span-full flex flex-wrap items-center gap-2 border-t border-gray-100 pt-3 text-sm">
                  <span className="mr-auto text-xs text-gray-500 max-sm:w-full">판매 {sold(item.id)}건 · 찜 {wished(item.id)}명 · 조회 {item.views.toLocaleString("ko-KR")}회</span>
                  {item.status === "approved" && !item.paused && <LinkButton href={`/shorts-market/${item.id}`} size="sm" variant="ghost">마켓에서 보기</LinkButton>}
                  <LinkButton href={`/creator/shorts-market/${item.id}/edit`} size="sm" variant="outline">{item.status === "rejected" ? "고쳐서 다시 신청" : "수정"}</LinkButton>
                  {item.status === "approved" && <SaleToggle id={item.id} paused={!!item.paused} />}
                </div>
                <details className="col-span-full border-t border-gray-100 text-sm">
                    <summary className="cursor-pointer py-3 font-semibold text-accent-700">{item.original_file ? "원본 파일 등록됨 · 바꾸기" : "원본 파일 올리기"}</summary>
                    <ShortsFileForm id={item.id} approved={item.status === "approved"} />
                </details>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
