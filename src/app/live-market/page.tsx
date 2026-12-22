import { BuildingTheme, RoomArtwork } from "@/components/layout/building-theme";
import Link from "next/link";
import { Brand } from "@/components/brand";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { roleHome } from "@/lib/routes";
import { logoutAction } from "@/lib/actions/auth-actions";
import type { LiveBroadcast, Product } from "@/lib/schema";

export const metadata = { title: "라이브 마켓" };

function extractYouTubeId(url: string): string | null {
  if (!url) return null;
  const patterns = [
    /youtube\.com\/embed\/([^?/]+)/,
    /youtube\.com\/watch\?v=([^&]+)/,
    /youtu\.be\/([^?]+)/,
    /youtube\.com\/live\/([^?]+)/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
}

// ─── 상태 배지 ────────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: LiveBroadcast["status"] }) {
  if (status === "live") {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-red-500 px-2 py-0.5 text-xs font-bold text-white">
        <span className="inline-block h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
        LIVE
      </span>
    );
  }
  if (status === "scheduled") {
    return (
      <span className="rounded-md border border-accent-400/30 bg-accent-50 px-2 py-0.5 text-xs font-semibold text-accent-700">
        예정
      </span>
    );
  }
  return (
    <span className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs font-semibold text-gray-500">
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
  const linkedProducts = products.filter((p) => broadcast.products.includes(p.id));
  const ytId = extractYouTubeId(broadcast.embed_url || broadcast.youtube_url);
  const thumbnail = ytId ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg` : null;

  return (
    <Link
      href={broadcast.broadcast_url}
      className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition hover:border-accent-400/30 hover:bg-accent-50"
    >
      {/* 썸네일 영역 */}
      <div className="relative aspect-video w-full overflow-hidden bg-white">
        {thumbnail ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={thumbnail}
            alt={broadcast.title}
            className="h-full w-full object-cover opacity-80 transition duration-300 group-hover:opacity-100 group-hover:scale-105"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600">
              <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
            </svg>
          </div>
        )}

        {/* 상태 배지 (좌상단) */}
        <div className="absolute left-2 top-2">
          <StatusBadge status={broadcast.status} />
        </div>

        {/* 상품 수 (우상단) */}
        {linkedProducts.length > 0 && (
          <div className="absolute right-2 top-2 flex items-center gap-1 rounded-md bg-black/60 px-1.5 py-0.5 text-xs font-semibold text-white backdrop-blur-sm">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/>
            </svg>
            {linkedProducts.length}
          </div>
        )}

        {/* 플레이 오버레이 */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition group-hover:opacity-100">
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-black/60 backdrop-blur-sm">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="white" stroke="none">
              <polygon points="5,3 19,12 5,21"/>
            </svg>
          </div>
        </div>
      </div>

      {/* 방송 정보 */}
      <div className="p-4">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-gray-900 group-hover:text-accent-700 transition">
          {broadcast.title}
        </h3>
        {broadcast.description && (
          <p className="mt-1 line-clamp-1 text-xs text-gray-500">{broadcast.description}</p>
        )}
        <div className="mt-2 flex items-center justify-between">
          <div className="flex items-center gap-1 text-xs text-gray-500">
            <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
            </svg>
            {broadcast.creator_name}
          </div>
          <span className="text-xs text-gray-600">
            {new Date(broadcast.created_at).toLocaleDateString("ko-KR")}
          </span>
        </div>
      </div>
    </Link>
  );
}

// ─── 섹션 ────────────────────────────────────────────────────────────────────
function BroadcastSection({
  title,
  icon,
  broadcasts,
  products,
}: {
  title: string;
  icon: React.ReactNode;
  broadcasts: LiveBroadcast[];
  products: Product[];
}) {
  if (broadcasts.length === 0) return null;
  return (
    <section className="mb-12">
      <h2 className="mb-5 inline-flex items-center gap-2 text-xl font-bold text-gray-900">
        {icon}
        {title}
        <span className="ml-1 rounded-full bg-gray-100 px-2 py-0.5 text-xs font-semibold text-gray-500">
          {broadcasts.length}
        </span>
      </h2>
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {broadcasts.map((b) => (
          <BroadcastCard key={b.id} broadcast={b} products={products} />
        ))}
      </div>
    </section>
  );
}

export default async function LiveMarketPage() {
  const user = await getCurrentUser();
  const db = getDb();
  const products = db.products;
  const broadcasts = db.live_broadcasts.slice().sort((a, b) => b.created_at.localeCompare(a.created_at));
  const liveBroadcasts = broadcasts.filter((b) => b.status === "live");
  const scheduledBroadcasts = broadcasts.filter((b) => b.status === "scheduled");
  const endedBroadcasts = broadcasts.filter((b) => b.status === "ended");

  return (
    <BuildingTheme theme={db.settings.tower?.theme} className="min-h-screen bg-[#f9f8fb] text-gray-900">

      {/* ── 헤더 ──────────────────────────────────────────────────────────────── */}
      <header
        className="sticky top-0 z-40 border-b border-gray-200 px-3 sm:px-5 py-3.5"
        style={{ background: "rgba(255,255,255,0.95)", backdropFilter: "blur(12px)" }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-1">
          {/* 로고 */}
          <Link href="/" className="text-lg font-black tracking-tight shrink-0">
            <Brand />
            <span className="ml-2 hidden sm:inline-block rounded-md border border-accent-400/30 bg-accent-50 px-1.5 py-0.5 text-[10px] font-bold text-accent-700 align-middle">
              라이브마켓
            </span>
          </Link>

          {/* 우측 버튼 영역 */}
          <div className="flex items-center gap-2 shrink-0">
            {user ? (
              <>
                <span className="hidden text-xs text-gray-500 sm:block">{user.name}님</span>
                <Link
                  href={roleHome(user.role)}
                  className="rounded-lg border border-gray-200 bg-white px-2 sm:px-3 py-2 text-xs font-semibold text-gray-900 hover:bg-accent-50 transition"
                >
                  마이페이지
                </Link>
                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="rounded-lg border border-gray-200 bg-white px-2 sm:px-3 py-2 text-xs font-semibold text-gray-600 hover:text-accent-700 hover:bg-accent-50 transition"
                  >
                    로그아웃
                  </button>
                </form>
              </>
            ) : (
              <Link href="/login" className="rounded-lg bg-accent-600 px-4 py-2 text-xs font-bold text-white">로그인</Link>
            )}
          </div>
        </div>
      </header>

      {/* ── 메인 콘텐츠 ───────────────────────────────────────────────────────── */}
      <main className="mx-auto max-w-6xl px-5 py-10">

        {/* 페이지 타이틀 */}
        <div className="market-intro mb-7 rounded-3xl p-6 sm:p-9">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-500">
            <span className="h-1.5 w-1.5 rounded-full bg-accent-600" />
            LIVE MARKET
          </div>
          <h1 className="text-3xl font-black text-gray-900 md:text-4xl">라이브 마켓</h1>
          <p className="mt-2 break-keep text-sm text-gray-700">
            크리에이터의 라이브 방송을 시청하고 상품을 구매하세요.

          </p>
        </div>

        {/* LIVE 방송 */}
        <BroadcastSection
          title="현재 방송중"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-red-700">
              <circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 010 8.49"/><path d="M7.76 16.24a6 6 0 010-8.49"/><path d="M20.07 4.93a10 10 0 010 14.14"/><path d="M3.93 19.07a10 10 0 010-14.14"/>
            </svg>
          }
          broadcasts={liveBroadcasts}
          products={products}
        />

        {/* 예정 방송 */}
        <BroadcastSection
          title="예정 방송"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-700">
              <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
            </svg>
          }
          broadcasts={scheduledBroadcasts}
          products={products}
        />

        {/* 지난 방송 */}
        <BroadcastSection
          title="지난 방송"
          icon={
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-gray-500">
              <rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
          }
          broadcasts={endedBroadcasts}
          products={products}
        />

        {broadcasts.length === 0 && (
          <section className="grid items-center overflow-hidden rounded-3xl bg-white md:grid-cols-2">
            <RoomArtwork room="studio" />
            <div className="break-keep p-5 sm:p-7 md:p-12">
              <h2 className="text-xl font-bold sm:text-2xl">첫 방송을 기다리고 있어요</h2>
              <p className="mb-6 mt-3 text-gray-600">방송이 등록되면 이곳에서 예정된 라이브와 소개 상품을 만날 수 있어요.</p>
              {user?.role === "creator" ?
                <Link className="font-bold text-accent-700" href="/creator/live-commerce/new">방송 등록하기 →</Link> :
                <Link className="font-bold text-accent-700" href="/shorts-market">숏폼 마켓 둘러보기 →</Link>}
            </div>
          </section>
        )}
      </main>
    </BuildingTheme>
  );
}
