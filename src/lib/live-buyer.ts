import type { LiveBuyer } from "@/app/live/[broadcastId]/LivePurchase";
import { isSellable } from "./commerce";
import { getPointChargeOptions } from "./payment/point-charge";
import { pgReview } from "./payment/provider";
import { activeSeller } from "./product-orders";
import { displayName, type Database, type Product, type Profile } from "./schema";
import { youtubeId } from "./youtube";

/** 상품 구매창에 채울 구매자 정보. 구매자가 아니면 null */
export function liveBuyer(db: Database, user: Profile | null): LiveBuyer | null {
  if (user?.role !== "buyer") return null;
  const { bankEnabled, brands } = getPointChargeOptions(db, user.id);
  return {
    name: user.name,
    phone: user.phone ?? "",
    points: db.buyer_wallets?.find((w) => w.buyer_id === user.id)?.point_balance ?? 0,
    paymentOptions: { bankEnabled, brands, directOnly: pgReview() },
  };
}

/** 누구나 보는 화면에는 공급가와 수수료율을 보내지 않는다. */
export function publicProduct(p: Product): Product {
  return { ...p, supply_price: 0, commission_rate: 0, created_by: "" };
}

/** 공개 중인 쇼츠 상품 페이지 목록 */
export function openShops(db: Database) {
  return db.creator_shorts_links
    .filter((link) => youtubeId(link.shorts_url) && activeSeller(db, link.creator_id))
    .map((link) => ({
      link,
      creator: displayName(db.profiles.find((p) => p.id === link.creator_id)) || "크리에이터",
      count: db.products.filter((p) => link.linked_product_ids.includes(p.id) && isSellable(p)).length,
    }))
    .filter((shop) => shop.count > 0)
    .sort((a, b) => b.link.created_at.localeCompare(a.link.created_at));
}
