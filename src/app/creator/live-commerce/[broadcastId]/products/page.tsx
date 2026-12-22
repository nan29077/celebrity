import { MediaImage } from "@/components/media-image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { addProductToBroadcastAction, removeProductFromBroadcastAction } from "@/lib/actions/live-actions";

export default async function BroadcastProductsPage(
  props: {
    params: Promise<{ broadcastId: string }>;
  }
) {
  const params = await props.params;
  const user = await requireRole("creator");
  const db = getDb();

  const broadcast = db.live_broadcasts?.find(
    (b) => b.id === params.broadcastId && b.creator_id === user.id
  );
  if (!broadcast) notFound();

  const allProducts = (db.products ?? []).filter((p) => p.display_status === "displayed" || true);
  const linkedIds = new Set(broadcast.products);
  const linkedProducts = allProducts.filter((p) => linkedIds.has(p.id));
  const availableProducts = allProducts.filter((p) => !linkedIds.has(p.id));

  return (
    <div>
      <div className="mx-auto max-w-2xl">
        {/* 헤더 */}
        <div className="ws-title mb-6 flex items-center gap-3">
          <Link href="/creator/live-commerce" className="text-gray-500 hover:text-accent-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <div>
            <h1 className="text-lg font-bold text-gray-900">상품 추가하기</h1>
            <p className="mt-1 line-clamp-2 text-xs text-gray-600">{broadcast.title}</p>
          </div>
        </div>

        {/* ── 현재 방송에 추가된 상품 ───────────────────────────────────── */}
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-3">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-700">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
              <line x1="3" y1="6" x2="21" y2="6"/>
              <path d="M16 10a4 4 0 01-8 0"/>
            </svg>
            <h2 className="text-sm font-semibold text-gray-900">방송 중인 상품 ({linkedProducts.length})</h2>
          </div>

          {linkedProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-8 text-center">
              <p className="text-sm text-gray-500">아직 추가된 상품이 없습니다.</p>
              <p className="text-xs text-gray-600 mt-1">아래에서 관리자 등록 상품을 추가하세요.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {linkedProducts.map((p) => {
                const discount = p.retail_price > p.price
                  ? Math.round((1 - p.price / p.retail_price) * 100) : 0;
                return (
                  <div key={p.id} className="flex items-center gap-3 rounded-2xl border border-accent-400/20 bg-accent-400/5 p-4">

                    <MediaImage product src={p.main_image_url} alt={p.name} className="h-14 w-14 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 line-clamp-1">{p.name}</p>
                      <div className="flex items-center gap-1.5 mt-0.5">
                        {discount > 0 && <span className="text-xs font-bold text-red-700">{discount}%</span>}
                        <span className="text-sm font-bold text-accent-700">{p.price.toLocaleString()}원</span>
                        {p.retail_price > p.price && (
                          <span className="text-xs text-gray-600 line-through">{p.retail_price.toLocaleString()}원</span>
                        )}
                      </div>
                    </div>
                    <form action={async () => {
                      "use server";
                      await removeProductFromBroadcastAction(params.broadcastId, p.id);
                    }}>
                      <button
                        type="submit"
                        className="rounded-lg border border-red-500/30 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 transition shrink-0"
                      >
                        제거
                      </button>
                    </form>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* ── 관리자 등록 상품에서 추가 ──────────────────────────────────── */}
        <section>
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500">
                <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/>
                <rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
              </svg>
              <h2 className="text-sm font-semibold text-gray-900">관리자 등록 상품 ({allProducts.length})</h2>
            </div>
            <span className="text-xs text-gray-500">{availableProducts.length}개 추가 가능</span>
          </div>

          {allProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-gray-200 bg-white py-10 text-center">
              <p className="text-sm text-gray-500">등록된 상품이 없습니다.</p>
              <Link
                href="/admin/products/new"
                className="inline-block mt-3 rounded-xl bg-accent-600 px-4 py-2 text-xs font-semibold text-white hover:bg-accent-700 transition"
              >
                상품 등록하러 가기
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {allProducts.map((p) => {
                const isLinked = linkedIds.has(p.id);
                const discount = p.retail_price > p.price
                  ? Math.round((1 - p.price / p.retail_price) * 100) : 0;
                return (
                  <div
                    key={p.id}
                    className={`flex items-center gap-3 rounded-2xl border p-4 transition ${
                      isLinked
                        ? "border-gray-200 bg-gray-50 opacity-60"
                        : "border-gray-200 bg-white hover:border-gray-200"
                    }`}
                  >

                    <MediaImage product src={p.main_image_url} alt={p.name} className="h-14 w-14 rounded-xl object-cover shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 line-clamp-1">{p.name}</p>
                      <p className="text-xs text-gray-500 line-clamp-1 mt-0.5">{p.summary}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        {discount > 0 && <span className="text-xs font-bold text-red-700">{discount}%</span>}
                        <span className="text-sm font-bold text-accent-700">{p.price.toLocaleString()}원</span>
                        {p.retail_price > p.price && (
                          <span className="text-xs text-gray-600 line-through">{p.retail_price.toLocaleString()}원</span>
                        )}
                      </div>
                    </div>

                    {isLinked ? (
                      <form action={async () => {
                        "use server";
                        await removeProductFromBroadcastAction(params.broadcastId, p.id);
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-50 hover:text-accent-700 transition shrink-0"
                        >
                          제거
                        </button>
                      </form>
                    ) : (
                      <form action={async () => {
                        "use server";
                        await addProductToBroadcastAction(params.broadcastId, p.id);
                      }}>
                        <button
                          type="submit"
                          className="rounded-lg bg-accent-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-accent-700 transition shrink-0"
                        >
                          추가
                        </button>
                      </form>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 하단 확인 버튼 */}
        <div className="mt-8 pt-6 border-t border-gray-200">
          <Link
            href="/creator/live-commerce"
            className="block w-full rounded-xl bg-gray-50 py-3 text-center text-sm font-semibold text-gray-500 hover:bg-gray-50 transition"
          >
            완료
          </Link>
        </div>
      </div>
    </div>
  );
}
