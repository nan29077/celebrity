import { MarketShell } from "@/components/shorts-market/Market";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { shortsOnSale } from "@/lib/market-purchase";
import { ShortsDetailClient } from "./_detail-client";

export default async function ShortsMarketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await getCurrentUser();
  const db = getDb();
  const item = db.shorts_market_items?.find((i) => i.id === id);
  const purchase = user && db.shorts_market_purchases?.find((p) => p.item_id === id && p.buyer_id === user.id && p.status === "completed");
  // 판매가 멈춘 숏폼은 이미 구매한 사람에게만 계속 보인다.
  if (!item || (!shortsOnSale(db, item) && !purchase)) notFound();

  return (
    <MarketShell theme={db.settings.tower?.theme} role={user?.role}>
      <ShortsDetailClient
        item={{ ...item, admin_memo: null, original_file: null }}
        hasFile={!!item.original_file}
        own={user?.id === item.creator_id}
        role={user?.role ?? null}
        purchaseId={purchase?.id ?? null}
        discount={user ? db.buyer_wallets.find((w) => w.buyer_id === user.id)?.discount_balance ?? 0 : 0}
        wished={!!user && (db.buyer_wishlists ?? []).some((w) => w.buyer_id === user.id && w.video_id === id)}
      />
    </MarketShell>
  );
}
