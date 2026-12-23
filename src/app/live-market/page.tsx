import Link from "next/link";
import { Clock, MonitorPlay, Play, Radio, ShoppingBag, UserRound } from "lucide-react";
import { MarketEmpty, MarketHero, MarketShell } from "@/components/shorts-market/Market";
import { ThumbImage } from "@/components/shorts-market/ThumbImage";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { isSellable } from "@/lib/commerce";
import { youtubeId } from "@/lib/youtube";
import type { LiveBroadcast, Product } from "@/lib/schema";

export const metadata = { title: "라이브 마켓" };

// ─── 상태 배지 ────────────────────────────────────────────────────────────────
function StatusBadge({ broadcast }: { broadcast: LiveBroadcast }) {
  const { status } = broadcast;
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
        {broadcast.replay_url && !broadcast.youtube_url ? "녹화 테스트 LIVE" : "LIVE"}
      </span>
    );
  }
  if (status === "scheduled") {
    return (
      <span className="rounded-full border border-accent-400/30 bg-accent-50 px-2 py-0.5 text-xs font-semibold text-accent-700">
        예정
      </span>
    );
  }
  if (broadcast.replay_url) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">
        <Play size={12} fill="currentColor" />다시보기
      </span>
    );
  }
  return (
    <span className="rounded-full border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-semibold text-gray-500">
      종료
    </span>
  );
}

// ─── 방송 카드 ────────────────────────────────────────────────────────────────
function BroadcastCard({
  broadcast,
  products,
}: {
  broadcast: LiveBroadcast;
  products: Product[];
}) {
  const linkedProducts = products.filter((p) => broadcast.products.includes(p.id) && isSellable(p));
  const ytId = youtubeId(broadcast.youtube_url);
  const thumbnail = ytId ? `https://img.youtube.com/vi/${ytId}/mqdefault.jpg` : broadcast.thumbnail_url ?? "";

  return (
    <Link href={broadcast.broadcast_url} className="market-card group">
      <div className="relative aspect-video w-full overflow-hidden">
        <ThumbImage src={thumbnail} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
        <div className="absolute left-3 top-3"><StatusBadge broadcast={broadcast} /></div>
        {linkedProducts.length > 0 && (
          <div className="absolute right-3 top-3 flex items-center gap-1 rounded-full bg-black/60 px-2 py-1 text-xs font-semibold text-white">
            <ShoppingBag size={13} /> 상품 {linkedProducts.length}
          </div>
        )}
        <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100">
          <Play size={44} className="rounded-full bg-black/60 p-3 text-white" fill="currentColor" />
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-4">
        <h3 className="line-clamp-2 font-bold leading-snug group-hover:text-accent-700">{broadcast.title}</h3>
        {broadcast.description && <p className="line-clamp-2 text-sm text-gray-600">{broadcast.description}</p>}
        <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-2 text-sm text-gray-500">
          <span className="flex min-w-0 items-center gap-1">
            <UserRound size={15} className="shrink-0" />{broadcast.creator_name}
          </span>
          <time dateTime={broadcast.created_at}>{new Date(broadcast.created_at).toLocaleDateString("ko-KR")}</time>
        </div>
      </div>
    </Link>
  );
}

export default async function LiveMarketPage() {
  const user = await getCurrentUser();
  const db = getDb();
  const broadcasts = db.live_broadcasts.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const sections = [
    { status: "live", title: "방송 중", Icon: Radio },
    { status: "scheduled", title: "예정 방송", Icon: Clock },
    { status: "ended", title: "지난 방송", Icon: MonitorPlay },
  ].map(section => ({ ...section, items: broadcasts.filter(b => b.status === section.status) }))
    .filter(section => section.items.length);

  return (
    <MarketShell theme={db.settings.tower?.theme} role={user?.role}>
      <main className="market-wrap market-main">
        <MarketHero market="live">
          {sections.length > 0 && (
            <nav className="market-filters mt-5" aria-label="방송 상태별 바로가기">
              {sections.map(({ status, title, items }) => (
                <a key={status} href={`#${status}`}>{title} {items.length}</a>
              ))}
            </nav>
          )}
        </MarketHero>

        {sections.map(({ status, title, Icon, items }) => (
          <section key={status} id={status} className="scroll-mt-24">
            <h2 className="market-heading"><Icon size={22} />{title} <span>{items.length}</span></h2>
            <div className={`grid gap-4 min-[520px]:grid-cols-2 md:grid-cols-3 ${items.length > 3 ? "xl:grid-cols-4" : ""}`}>
              {items.map(b => <BroadcastCard key={b.id} broadcast={b} products={db.products} />)}
            </div>
          </section>
        ))}
        {!sections.length && <MarketEmpty market="live" role={user?.role} />}
      </main>
    </MarketShell>
  );
}
