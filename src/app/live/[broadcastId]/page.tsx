import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import LiveRoomClient from "./LiveRoomClient";

/** YouTube URL에서 videoId 추출 후 embed URL 생성 (autoplay=1 포함) */
function toEmbedWithAutoplay(url: string): string {
  let id = "";
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      id = u.pathname.replace("/", "");
    } else if (u.pathname.includes("/live/")) {
      id = u.pathname.split("/live/")[1]?.split("?")[0] ?? "";
    } else {
      id = u.searchParams.get("v") ?? "";
    }
  } catch {
    const m = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
    if (m) id = m[1];
  }
  if (!id) return url;
  return `https://www.youtube.com/embed/${id}?autoplay=1&rel=0&modestbranding=1&playsinline=1&enablejsapi=1`;
}

export default function LiveBroadcastPage({
  params,
}: {
  params: { broadcastId: string };
}) {
  const db = getDb();
  const broadcast = db.live_broadcasts?.find((b) => b.id === params.broadcastId);
  if (!broadcast) notFound();

  const products = (db.products ?? []).filter((p) => broadcast.products.includes(p.id));
  const currentUser = getCurrentUser();
  const isLoggedIn = !!currentUser;

  // embed URL에 autoplay=1 추가 (live 상태일 때만)
  const embedUrl =
    broadcast.status === "live"
      ? toEmbedWithAutoplay(broadcast.youtube_url)
      : broadcast.embed_url;

  return (
    <LiveRoomClient
      broadcast={broadcast}
      products={products}
      embedUrl={embedUrl}
      isLoggedIn={isLoggedIn}
    />
  );
}
