import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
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

  const products = (db.products ?? []).filter((p) => broadcast.products.includes(p.id));
  const currentUser = await getCurrentUser();
  const isLoggedIn = !!currentUser;

  const embedUrl = embedFor(broadcast.youtube_url, broadcast.status === "live");

  return (
    <LiveRoomClient
      broadcast={broadcast}
      products={products}
      embedUrl={embedUrl}
      isLoggedIn={isLoggedIn}
    />
  );
}
