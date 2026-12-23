import { openable } from "./market-purchase";
import { isUploadPath } from "./uploads";
import { youtubeId } from "./youtube";
import type { Database, ShortsMarketPurchase, VideoPurchase } from "./schema";

export interface BuyerPurchase {
  id: string;
  title: string;
  thumbnail: string | null;
  amount: number;
  status: VideoPurchase["status"];
  download_count: number;
  created_at: string;
  /** 원본 주소. 아직 받을 수 없거나 샘플이면 null */
  url: string | null;
  /** 할인 잔액으로 낸 금액 */
  discount: number;
  /** 유튜브 링크가 아니라 파일을 내려받는 구매인지 */
  file: boolean;
}

/** 영상 판매(video_purchases)와 숏폼 마켓(shorts_market_purchases) 구매를 한 목록으로 합친다. */
export function buyerPurchases(db: Database, userId: string): BuyerPurchase[] {
  const videos = (db.video_purchases ?? []).filter((p) => p.buyer_id === userId).map((p) => {
    const video = db.videos.find((v) => v.id === p.video_id);
    return {
      ...pick(p), title: video?.title ?? "삭제된 영상", thumbnail: video?.thumbnail_url ?? null,
      url: p.status === "completed" ? openable(video?.original_video_url) : null, file: isUploadPath(video?.original_video_url),
    };
  });
  const shorts = (db.shorts_market_purchases ?? []).filter((p) => p.buyer_id === userId).map((p) => {
    const item = db.shorts_market_items?.find((i) => i.id === p.item_id);
    return {
      ...pick(p), title: item?.title ?? "삭제된 영상", thumbnail: item?.thumbnail_url ?? null,
      url: p.status !== "completed" || !item ? null
        : item.original_file ? `${item.original_file}?download=1`
        : youtubeId(item.youtube_url) ? item.youtube_url : null,
      file: !!item?.original_file,
    };
  });
  return [...videos, ...shorts].sort((a, b) => b.created_at.localeCompare(a.created_at));
}

function pick({ id, amount, status, download_count, created_at, discount_used }: VideoPurchase | ShortsMarketPurchase) {
  return { id, amount, status, download_count: download_count ?? 0, created_at, discount: discount_used ?? 0 };
}
