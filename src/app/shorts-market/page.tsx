import { BuildingTheme, RoomArtwork } from "@/components/layout/building-theme";
import { roleHome } from "@/lib/routes";
import { Brand } from "@/components/brand";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { logoutAction } from "@/lib/actions/auth-actions";
import type { ShortsMarketCategory, ShortsMarketItem } from "@/lib/schema";
import { ShortsMarketFooter } from "@/components/shorts-market/ShortsMarketFooter";
import { ThumbImage } from "@/components/shorts-market/ThumbImage";
import { defaultShortsMarketFooter } from "@/lib/seed";

export const metadata = { title: "숏폼 마켓" };

const ALL_CATEGORIES: ShortsMarketCategory[] = [
  "스포츠", "오락", "유머", "음악", "게임",
  "뷰티/패션", "푸드", "여행", "교육", "테크/IT",
  "반려동물", "자연/아웃도어",
];

const ALL_TAGS = [
  "#바이럴", "#챌린지", "#댄스", "#먹방", "#일상",
  "#리뷰", "#코미디", "#뮤직", "#운동", "#여행",
];

const TREND_TAGS = [
  "#바이럴", "#댄스챌린지", "#먹방", "#일상브이로그", "#K뷰티",
  "#홈트", "#숏폼", "#리뷰", "#ASMR", "#여행",
  "#뮤직", "#운동루틴", "#꿀팁", "#레시피", "#패션하울",
  "#스포츠하이라이트", "#게임클립", "#웃긴영상", "#힐링", "#챌린지",
];

function formatPrice(n: number) {
  return n.toLocaleString("ko-KR") + "원";
}
function formatViews(n: number) {
  if (n >= 1_000_000) return (n / 1_000_000).toFixed(1) + "M";
  if (n >= 1_000) return (n / 1_000).toFixed(0) + "K";
  return String(n);
}

// ── 썸네일 URL 보정 ──────────────────────────────────────────────────────────
function safeThumb(url: string): string {
  return url.replace(/\/hqdefault\.jpg$/, "/mqdefault.jpg");
}

// ── 랭크 뱃지 색상 ──────────────────────────────────────────────────────────
function rankBadgeStyle(rank: number): string {
  if (rank === 1) return "bg-yellow-400 text-black";
  if (rank === 2) return "bg-gray-300 text-black";
  if (rank === 3) return "bg-accent-600 text-white";
  return "bg-gray-100 text-gray-600";
}

// ── 크리에이터 결정론적 색상 ─────────────────────────────────────────────────
function creatorGradient(name: string): string {
  const hash = name.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  const palettes = [
    "from-accent-400/40 to-orange-500/30",
    "from-blue-400/40 to-purple-500/30",
    "from-green-400/40 to-teal-500/30",
    "from-pink-400/40 to-rose-500/30",
  ];
  return palettes[hash % palettes.length];
}

function fakeFollowers(name: string): number {
  const hash = name.split("").reduce((s, c) => s + c.charCodeAt(0), 0);
  return (hash % 50 + 5) * 1000;
}

// ── TOP5 그리드 카드 ──────────────────────────────────────────────────────────
function Top5Card({ item, rank }: { item: ShortsMarketItem; rank: number }) {
  return (
    <Link
      href={`/shorts-market/${item.id}`}
      className="group relative overflow-hidden rounded-2xl border border-white/10 bg-black transition duration-200 hover:border-accent-400/50 hover:scale-[1.03]"
    >
      {/* 9:16 portrait thumbnail */}
      <div className="relative w-full" style={{ paddingBottom: "177.78%" }}>
        <ThumbImage
          src={safeThumb(item.thumbnail_url)}
          alt={item.title}
          className="absolute inset-0 h-full w-full object-cover"
          portrait
        />
        {/* 플레이 오버레이 */}
        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition bg-black/40">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-400/90">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="black" stroke="none">
              <polygon points="5,3 19,12 5,21"/>
            </svg>
          </div>
        </div>
        {/* 랭크 뱃지 */}
        <span className={`absolute top-2 left-2 flex h-7 w-7 items-center justify-center rounded-full text-xs font-black ${rankBadgeStyle(rank)}`}>
          {rank}
        </span>
        {/* 하단 그라데이션 */}
        <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-black/90 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-2">
          <p className="text-xs font-semibold text-white line-clamp-2 leading-tight">{item.title}</p>
          <p className="mt-1 text-[10px] text-white/60 flex items-center gap-1">
            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/>
              <circle cx="12" cy="12" r="3"/>
            </svg>
            {formatViews(item.views)}
          </p>
        </div>
      </div>
    </Link>
  );
}

// ── 순위 리스트 카드 ─────────────────────────────────────────────────────────
function RankListCard({
  item,
  rank,
  label,
}: {
  item: ShortsMarketItem;
  rank: number;
  label: string;
}) {
  return (
    <Link
      href={`/shorts-market/${item.id}`}
      className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white p-3 transition hover:border-accent-400/30 hover:bg-accent-50"
    >
      {/* 순위 번호 */}
      <span className={`flex-shrink-0 flex h-8 w-8 items-center justify-center rounded-xl text-sm font-black ${rankBadgeStyle(rank)}`}>
        {rank}
      </span>
      {/* 썸네일 */}
      <div className="flex-shrink-0 h-14 w-10 overflow-hidden rounded-lg bg-black">
        <ThumbImage
          src={safeThumb(item.thumbnail_url)}
          alt={item.title}
          className="h-full w-full object-cover"
          portrait
        />
      </div>
      {/* 정보 */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold text-gray-900 line-clamp-1">{item.title}</p>
        <p className="mt-0.5 text-xs text-gray-500 line-clamp-1">{item.creator_name}</p>
        <p className="mt-0.5 text-xs text-accent-700">{label}</p>
      </div>
      {/* 조회수 */}
      <span className="flex-shrink-0 text-xs font-semibold text-gray-600">
        {formatViews(item.views)}
      </span>
    </Link>
  );
}

// ── 메인 그리드 카드 (hover 효과 강화) ──────────────────────────────────────
function ShortsCard({ item }: { item: ShortsMarketItem }) {
  return (
    <Link
      href={`/shorts-market/${item.id}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-gray-200 bg-white transition duration-200 hover:border-accent-400/40 hover:bg-accent-50 hover:scale-[1.02] hover:shadow-lg hover:shadow-accent-400/5"
    >
      <div className="relative aspect-video w-full overflow-hidden bg-black">
        <ThumbImage
          src={safeThumb(item.thumbnail_url)}
          alt={item.title}
          className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
        />
        <div className="absolute inset-0 flex items-center justify-center opacity-0 transition-all duration-200 group-hover:opacity-100 bg-black/50">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-accent-400/90 shadow-lg shadow-accent-400/30 scale-90 group-hover:scale-100 transition-transform duration-200">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="black" stroke="none">
              <polygon points="5,3 19,12 5,21"/>
            </svg>
          </div>
        </div>
        <span className="absolute bottom-2 left-2 rounded-md bg-black/70 px-2 py-0.5 text-xs text-white">
          {item.category}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug text-gray-900">
          {item.title}
        </h3>
        <p className="text-xs text-gray-500">{item.creator_name}</p>

        <div className="mt-auto flex items-center justify-between pt-2">
          <span className="flex items-center gap-1 text-xs text-gray-500">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>
            </svg>
            {formatViews(item.views)}
          </span>
          <span className="text-sm font-bold text-accent-700">{formatPrice(item.price)}</span>
        </div>
      </div>
    </Link>
  );
}

export default async function ShortsMarketPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; tag?: string; q?: string }>;
}) {
  const params = await searchParams;
  const db = getDb();
  const allItems = (db.shorts_market_items ?? []).filter((i) => i.status === "approved");

  const activeCategory = params.category as ShortsMarketCategory | undefined;
  const activeTag = params.tag;
  const query = params.q?.trim().toLowerCase();

  // ── 필터링된 결과 (그리드용) ─────────────────────────────────────────────
  let filteredItems = allItems;
  if (activeCategory) filteredItems = filteredItems.filter((i) => i.category === activeCategory);
  if (activeTag) filteredItems = filteredItems.filter((i) => i.tags.includes(activeTag));
  if (query) {
    filteredItems = filteredItems.filter(
      (i) =>
        i.title.toLowerCase().includes(query) ||
        i.description.toLowerCase().includes(query) ||
        i.tags.some((t) => t.toLowerCase().includes(query))
    );
  }
  filteredItems = [...filteredItems].sort((a, b) => b.views - a.views);

  // ── 랭킹 데이터 ──────────────────────────────────────────────────────────
  const sortedByViews = [...allItems].sort((a, b) => b.views - a.views);
  const top5 = sortedByViews.slice(0, 5);

  const now30 = Date.now() - 30 * 24 * 60 * 60 * 1000;
  const now7 = Date.now() - 7 * 24 * 60 * 60 * 1000;

  const monthly5 = [...allItems]
    .filter((i) => new Date(i.created_at).getTime() > now30)
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  const weekly5 = [...allItems]
    .filter((i) => new Date(i.created_at).getTime() > now7)
    .sort((a, b) => b.views - a.views)
    .slice(0, 5);

  const monthly = monthly5.length >= 3 ? monthly5 : sortedByViews.slice(5, 10);
  const weekly = weekly5.length >= 3 ? weekly5 : sortedByViews.slice(0, 5);

  // ── 신규 크리에이터 스포트라이트 ─────────────────────────────────────────
  const seenCreators = new Set<string>();
  const spotlightCreators: { name: string; videoCount: number; followers: number }[] = [];
  [...allItems]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .forEach((item) => {
      if (!seenCreators.has(item.creator_name) && spotlightCreators.length < 4) {
        seenCreators.add(item.creator_name);
        const count = allItems.filter((i) => i.creator_name === item.creator_name).length;
        spotlightCreators.push({
          name: item.creator_name,
          videoCount: count,
          followers: fakeFollowers(item.creator_name),
        });
      }
    });

  // ── 카테고리별 BEST ───────────────────────────────────────────────────────
  const BEST_CATEGORIES = ["뷰티/패션", "푸드", "여행", "오락"] as const;
  const categoryBestItems = BEST_CATEGORIES.map((cat) => ({
    cat,
    item: allItems
      .filter((i) => i.category === cat)
      .sort((a, b) => b.views - a.views)[0] ?? null,
  })).filter((x): x is { cat: (typeof BEST_CATEGORIES)[number]; item: ShortsMarketItem } => x.item !== null);

  // ── 통계 ─────────────────────────────────────────────────────────────────
  const totalViews = allItems.reduce((s, i) => s + i.views, 0);

  const currentUser = await getCurrentUser();
  const footerSettings = db.settings?.shorts_market_footer ?? defaultShortsMarketFooter();

  return (
    <BuildingTheme theme={db.settings.tower?.theme} className="min-h-screen bg-[#f9f8fb]">
      {/* ── 브랜드 헤더 ────────────────────────────────────────────────────── */}
      <header className="sticky top-0 z-50 border-b border-gray-200 bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-1 px-3 py-3 sm:px-6">
          {/* 텍스트 로고 */}
          <Link href="/" className="text-lg sm:text-xl"><Brand /></Link>
          {/* 우측 버튼 */}
          <div className="flex items-center gap-2">
            {currentUser ? (
              <>
                <Link
                  href={roleHome(currentUser.role)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-2 py-2 text-xs sm:px-3 sm:text-sm font-medium text-gray-800 transition hover:border-accent-400/50 hover:text-accent-700"
                >
                  <svg className="hidden sm:block" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2"/><circle cx="12" cy="7" r="4"/>
                  </svg>
                  마이페이지
                </Link>
                <form action={logoutAction}>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 px-2 py-2 text-xs sm:px-3 sm:text-sm font-medium text-gray-500 transition hover:border-gray-200 hover:text-gray-800"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>
                    </svg>
                    로그아웃
                  </button>
                </form>
              </>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-xl bg-accent-600 px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-accent-700"
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4"/><polyline points="10 17 15 12 10 7"/><line x1="15" y1="12" x2="3" y2="12"/>
                </svg>
                로그인
              </Link>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* ── 히어로 배너 ────────────────────────────────────────────────────── */}
        <div className="market-intro">
          <div className="relative mx-auto max-w-[1600px] px-4 py-10 sm:py-14 text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-accent-400/30 bg-accent-50 px-4 py-1.5 text-xs font-semibold text-accent-700 mb-5">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>
              </svg>
              인기 숏폼 영상 마켓플레이스
            </div>

            <h1 className="text-4xl sm:text-5xl font-extrabold text-gray-900 tracking-tight">
              숏폼<span className="text-accent-700">마켓</span>
            </h1>
            <p className="mt-3 break-keep text-sm sm:text-base text-gray-700 max-w-lg mx-auto">
              검증된 숏폼 영상을 구매해 마케팅에 바로 활용하세요
            </p>

            {/* 검색 */}
            <form className="mx-auto mt-7 flex max-w-xl gap-2">
              <div className="relative flex-1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-500 pointer-events-none">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <input
                  name="q"
                  defaultValue={query}
                  placeholder="제목, 태그, 크리에이터 검색" aria-label="숏폼 검색"
                  className="w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:border-accent-400 focus:outline-none focus:ring-2 focus:ring-accent-400/20"

                />
              </div>
              {activeCategory && <input type="hidden" name="category" value={activeCategory} />}
              {activeTag && <input type="hidden" name="tag" value={activeTag} />}
              <button
                type="submit"
                className="rounded-xl bg-accent-600 px-5 py-3 text-sm font-semibold text-white hover:bg-accent-700 transition"
              >
                검색
              </button>
            </form>

            {/* 간단 통계 */}
            {allItems.length > 0 && <div className="mt-8 flex items-center justify-center gap-4 sm:gap-8 text-sm">
              <div className="text-center">
                <p className="text-2xl font-black text-accent-700">{allItems.length}+</p>
                <p className="text-xs text-gray-500 mt-0.5">등록 영상</p>
              </div>
              <div className="h-8 w-px bg-gray-100" />
              <div className="text-center">
                <p className="text-2xl font-black text-accent-700">{formatViews(totalViews)}</p>
                <p className="text-xs text-gray-500 mt-0.5">총 조회수</p>
              </div>
              <div className="h-8 w-px bg-gray-100" />
              <div className="text-center">
                <p className="text-2xl font-black text-accent-700">즉시</p>
                <p className="text-xs text-gray-500 mt-0.5">다운로드</p>
              </div>
            </div>}
          </div>
        </div>

        <div className="mx-auto max-w-[1400px] px-4 py-8 space-y-10">


          {!allItems.length && (
            <section className="mx-auto grid max-w-4xl items-center overflow-hidden rounded-3xl border border-gray-100 bg-white sm:grid-cols-2">
              <div className="h-44 sm:h-64"><RoomArtwork room="commerce" /></div>
              <div className="break-keep p-6 sm:p-9">
                <h2 className="text-xl font-bold">첫 숏폼을 기다리고 있어요</h2>
                <p className="mb-5 mt-2 text-sm leading-relaxed text-gray-600">크리에이터가 등록한 영상은 심사가 끝나면 이곳에 공개돼요.</p>
                {currentUser?.role === "buyer" ? (
                  <Link className="font-bold text-accent-600" href="/buyer/custom-requests/new">원하는 영상 제작 의뢰하기 →</Link>
                ) : currentUser?.role === "creator" ? (
                  <Link className="font-bold text-accent-600" href="/creator/shorts-market/new">숏폼 등록하기 →</Link>
                ) : (
                  <Link className="font-bold text-accent-600" href="/live-market">라이브 마켓 둘러보기 →</Link>
                )}
              </div>
            </section>
          )}

          {/* ── 이번주 인기 TOP 5 ─────────────────────────────────────────── */}
          {top5.length > 0 && (
            <section>
              <div className="flex items-center gap-3 mb-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-50">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-accent-700">
                    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
                  </svg>
                </span>
                <div>
                  <h2 className="text-lg font-bold text-gray-900">이번주 인기 TOP 5</h2>
                  <p className="text-xs text-gray-500">조회수 기준 인기 숏폼 영상</p>
                </div>
              </div>
              {/* 그리드 — mobile 2열, sm 3열, lg 5열로 전체 너비 균등 배분 */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                {top5.map((item, idx) => (
                  <Top5Card key={item.id} item={item} rank={idx + 1} />
                ))}
              </div>
            </section>
          )}

          {/* ── 신규 크리에이터 스포트라이트 ─────────────────────────────────── */}
          {spotlightCreators.length > 0 && (
            <section>
              <div className="flex items-center gap-3 mb-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-purple-50">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-purple-700">
                    <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/>
                    <circle cx="9" cy="7" r="4"/>
                    <path d="M23 21v-2a4 4 0 00-3-3.87"/>
                    <path d="M16 3.13a4 4 0 010 7.75"/>
                  </svg>
                </span>
                <div>
                  <h2 className="text-base font-bold text-gray-900">신규 크리에이터 스포트라이트</h2>
                  <p className="text-xs text-gray-500">최근 합류한 크리에이터를 만나보세요</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {spotlightCreators.map((creator) => (
                  <div
                    key={creator.name}
                    className="flex flex-col items-center gap-3 rounded-2xl border border-gray-200 bg-white p-4 text-center transition hover:border-purple-400/30 hover:bg-accent-50"
                  >
                    <div className={`flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br ${creatorGradient(creator.name)} text-xl font-black text-white`}>
                      {creator.name[0]}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-gray-900">{creator.name}</p>
                      <p className="mt-0.5 text-xs text-gray-500">{creator.videoCount}개 영상</p>
                    </div>
                    <span className="rounded-full bg-purple-50 px-3 py-1 text-xs font-medium text-purple-700">
                      {formatViews(creator.followers)} 팔로워
                    </span>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* ── 월간 순위 + 주간 순위 ─────────────────────────────────────── */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* 월간 순위 */}
            {monthly.length > 0 && (
              <section>
                <div className="flex items-center gap-3 mb-4">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-50">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-700">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                    </svg>
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">월간 순위</h2>
                    <p className="text-xs text-gray-500">이번 달 인기 영상</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {monthly.map((item, idx) => (
                    <RankListCard
                      key={item.id}
                      item={item}
                      rank={idx + 1}
                      label={formatViews(item.views) + " 조회"}
                    />
                  ))}
                </div>
              </section>
            )}

            {/* 주간 순위 */}
            {weekly.length > 0 && (
              <section>
                <div className="flex items-center gap-3 mb-4">
                  <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-green-50">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-green-700">
                      <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
                    </svg>
                  </span>
                  <div>
                    <h2 className="text-base font-bold text-gray-900">주간 순위</h2>
                    <p className="text-xs text-gray-500">이번 주 인기 영상</p>
                  </div>
                </div>
                <div className="flex flex-col gap-2">
                  {weekly.map((item, idx) => (
                    <RankListCard
                      key={item.id}
                      item={item}
                      rank={idx + 1}
                      label={formatViews(item.views) + " 조회"}
                    />
                  ))}
                </div>
              </section>
            )}
          </div>

          {/* ── 카테고리별 BEST 영상 ─────────────────────────────────────────── */}
          {categoryBestItems.length > 0 && (
            <section>
              <div className="flex items-center gap-3 mb-4">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-rose-50">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-rose-700">
                    <polygon points="12,2 15.09,8.26 22,9.27 17,14.14 18.18,21.02 12,17.77 5.82,21.02 7,14.14 2,9.27 8.91,8.26"/>
                  </svg>
                </span>
                <div>
                  <h2 className="text-base font-bold text-gray-900">카테고리별 BEST</h2>
                  <p className="text-xs text-gray-500">각 카테고리 조회수 1위 영상</p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {categoryBestItems.map(({ cat, item }) => (
                  <Link
                    key={cat}
                    href={`/shorts-market/${item.id}`}
                    className="group relative overflow-hidden rounded-2xl border border-white/10 bg-black transition duration-200 hover:border-accent-400/40 hover:scale-[1.02]"
                  >
                    <div className="relative aspect-video w-full">
                      <ThumbImage
                        src={safeThumb(item.thumbnail_url)}
                        alt={item.title}
                        className="absolute inset-0 h-full w-full object-cover transition duration-300 group-hover:scale-110"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                      <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition">
                        <div className="flex h-10 w-10 items-center justify-center rounded-full bg-accent-400/90">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="black" stroke="none">
                            <polygon points="5,3 19,12 5,21"/>
                          </svg>
                        </div>
                      </div>
                      <div className="absolute top-2 left-2 rounded-full bg-accent-400/90 px-2 py-0.5 text-[10px] font-bold text-black">
                        {cat}
                      </div>
                      <div className="absolute bottom-0 left-0 right-0 p-2">
                        <p className="text-xs font-semibold text-white line-clamp-1">{item.title}</p>
                        <p className="mt-0.5 text-[10px] text-white/60">{formatViews(item.views)} 조회</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* ── 실시간 트렌드 태그 클라우드 ──────────────────────────────────── */}
          <section>
            <div className="flex items-center gap-3 mb-4">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-accent-50">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-accent-700">
                  <path d="M20.59 13.41l-7.17 7.17a2 2 0 01-2.83 0L2 12V2h10l8.59 8.59a2 2 0 010 2.82z"/>
                  <line x1="7" y1="7" x2="7.01" y2="7"/>
                </svg>
              </span>
              <div>
                <h2 className="text-base font-bold text-gray-900">실시간 트렌드 태그</h2>
                <p className="text-xs text-gray-500">지금 인기 있는 해시태그</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {TREND_TAGS.map((tag, i) => {
                const sizes = ["text-base", "text-sm", "text-xs", "text-sm", "text-base"];
                const weights = ["font-bold", "font-semibold", "font-medium", "font-semibold", "font-bold"];
                return (
                  <Link
                    key={tag}
                    href={`/shorts-market?tag=${encodeURIComponent(tag)}`}
                    className={`rounded-full border border-accent-400/30 bg-accent-50 px-3 py-1.5 text-accent-700 transition hover:bg-accent-50 hover:text-accent-700 hover:border-accent-400/50 ${sizes[i % sizes.length]} ${weights[i % weights.length]}`}
                  >
                    {tag}
                  </Link>
                );
              })}
            </div>
          </section>

          {/* ── 구분선 / 전체 영상 ────────────────────────────────────────────── */}
          <div className="border-t border-gray-200 pt-2">
            <div className="flex items-center gap-3 mb-5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gray-100">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-gray-600">
                  <rect x="2" y="4" width="20" height="16" rx="3"/><polygon points="10,9 16,12 10,15"/>
                </svg>
              </span>
              <h2 className="text-base font-bold text-gray-900">전체 영상</h2>
            </div>

            {/* 카테고리 탭 */}
            <div className="scrollbar-hide -mx-4 flex gap-2 overflow-x-auto px-4 pb-2">
              <Link
                href="/shorts-market"
                className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                  !activeCategory
                    ? "bg-accent-600 text-white"
                    : "border border-gray-200 text-gray-500 hover:border-accent-400/50 hover:text-accent-700"
                }`}
              >
                전체
              </Link>
              {ALL_CATEGORIES.map((cat) => (
                <Link
                  key={cat}
                  href={`/shorts-market?category=${encodeURIComponent(cat)}`}
                  className={`shrink-0 rounded-full px-4 py-1.5 text-sm font-medium transition ${
                    activeCategory === cat
                      ? "bg-accent-600 text-white"
                      : "border border-gray-200 text-gray-500 hover:border-accent-400/50 hover:text-accent-700"
                  }`}
                >
                  {cat}
                </Link>
              ))}
            </div>

            {/* 태그 필터 */}
            <div className="scrollbar-hide -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-2">
              {ALL_TAGS.map((tag) => {
                const active = activeTag === tag;
                const base = activeCategory
                  ? `/shorts-market?category=${encodeURIComponent(activeCategory)}`
                  : "/shorts-market";
                return (
                  <Link
                    key={tag}
                    href={
                      active
                        ? activeCategory
                          ? `/shorts-market?category=${encodeURIComponent(activeCategory)}`
                          : "/shorts-market"
                        : `${base}&tag=${encodeURIComponent(tag)}`
                    }
                    className={`shrink-0 rounded-full px-3 py-1 text-xs font-medium transition ${
                      active
                        ? "bg-accent-50 text-accent-700 ring-1 ring-accent-400"
                        : "border border-gray-200 text-gray-500 hover:border-accent-400/40 hover:text-accent-700"
                    }`}
                  >
                    {tag}
                  </Link>
                );
              })}
            </div>

            {/* 결과 수 */}
            <div className="mt-4 flex items-center justify-between mb-4">
              <p className="text-sm text-gray-500">
                {activeCategory || activeTag || query ? "검색 결과 " : "전체 "}
                <span className="font-semibold text-gray-900">{filteredItems.length}</span>개
              </p>
            </div>

            {/* 카드 그리드 */}
            {filteredItems.length === 0 ? (
              <div className="mt-16 text-center text-gray-500">
                <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 opacity-30">
                  <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
                </svg>
                <p className="text-sm">조건에 맞는 영상이 없습니다.</p>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {filteredItems.map((item) => (
                  <ShortsCard key={item.id} item={item} />
                ))}
              </div>
            )}
          </div>
        </div>

      </main>
      <ShortsMarketFooter settings={footerSettings} />
    </BuildingTheme>
  );
}
