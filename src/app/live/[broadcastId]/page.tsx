import { MarketShell } from "@/components/shorts-market/Market";
import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isSellable } from "@/lib/commerce";
import { youtubeId } from "@/lib/youtube";
import LiveRoomClient from "./LiveRoomClient";

/** 라이브 중에는 자동 재생한다. 유튜브 주소가 아니면 아무것도 불러오지 않는다. */
function embedFor(url: string, live: boolean): string {
  const id = youtubeId(url);
  if (!id) return "about:blank";
  return `https://www.youtube.com/embed/${id}?${live ? "autoplay=1&playsinline=1&enablejsapi=1&" : ""}rel=0&modestbranding=1`;
}

export default async function LiveBroadcastPage(
  props: {
    params: Promise<{ broadcastId: string }>;
  }
) {
  const params = await props.params;
  const db = getDb();
  const broadcast = db.live_broadcasts?.find((b) => b.id === params.broadcastId);
  if (!broadcast) notFound();

  // 누구나 보는 화면이므로 공급가와 수수료율은 보내지 않는다.
  const products = db.products
    .filter((p) => broadcast.products.includes(p.id) && isSellable(p))
    .map((p) => ({ ...p, supply_price: 0, commission_rate: 0, created_by: "" }));
  const currentUser = await getCurrentUser();
  const isLoggedIn = !!currentUser;

  const embedUrl = embedFor(broadcast.youtube_url, broadcast.status === "live");

  return (
    <MarketShell theme={db.settings.tower?.theme} role={currentUser?.role} room>
      <LiveRoomClient
        broadcast={broadcast}
        products={products}
        embedUrl={embedUrl}
        isLoggedIn={isLoggedIn}
        canModerate={currentUser?.role === "admin" || currentUser?.id === broadcast.creator_id}
        buyer={currentUser?.role === "buyer" ? {
          name: currentUser.name,
          phone: currentUser.phone ?? "",
          points: db.buyer_wallets?.find((w) => w.buyer_id === currentUser.id)?.point_balance ?? 0,
        } : null}
      />
    </MarketShell>
  );
}
