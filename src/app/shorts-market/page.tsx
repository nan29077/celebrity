import { Calendar, Clock, Eye, Film, Hash, Play, Search, SearchX, Star, TrendingUp, Users } from "lucide-react";
import { MarketEmpty, MarketHero, MarketShell } from "@/components/shorts-market/Market";
import Link from "next/link";
import { getDb } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import type { ShortsMarketCategory, ShortsMarketItem } from "@/lib/schema";
import { ShortsMarketFooter } from "@/components/shorts-market/ShortsMarketFooter";
import { MarketTabs } from "@/components/shorts-market/market-tabs";
import { ThumbImage } from "@/components/shorts-market/ThumbImage";
import { shortsOnSale } from "@/lib/market-purchase";
import { marketFooter } from "@/lib/seed";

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

function ShortsCard({ item }: { item: ShortsMarketItem }) {
  const portrait = !!item.preview_url;
  return (
    <Link href={`/shorts-market/${item.id}`} className={portrait ? "market-card group" : "market-card group self-start"}>
      <div className={`relative overflow-hidden ${portrait ? "aspect-[9/16]" : "aspect-video"}`}>
        <ThumbImage src={safeThumb(item.thumbnail_url)} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" portrait={portrait} />
        {portrait && (
          <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">
            <Play size={12} fill="currentColor" />미리보기
          </span>
        )}
        <span className="absolute inset-0 grid place-items-center opacity-0 transition group-hover:opacity-100 group-focus-visible:opacity-100">
          <Play size={44} className="rounded-full bg-black/60 p-3 text-white" fill="currentColor" />
        </span>
        <span className="absolute bottom-2 left-2 rounded-full bg-black/65 px-2 py-1 text-xs text-white">{item.category}</span>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <h3 className="line-clamp-2 text-sm font-bold leading-snug group-hover:text-accent-700 sm:text-base">{item.title}</h3>
        <p className="line-clamp-1 text-xs text-gray-500 sm:text-sm">{item.creator_name}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-1 pt-2">
          <span className="flex items-center gap-1 text-xs text-gray-500"><Eye size={14} />{formatViews(item.views)}</span>
          <span className="text-sm font-bold text-accent-700 sm:text-base">{formatPrice(item.price)}</span>
        </div>
      </div>
    </Link>
  );
}

function Rankings({ title, items }: { title: string; items: ShortsMarketItem[] }) {
  const Icon = title === "월간 순위" ? Calendar : Clock;
  return (
    <section>
      <h2 className="market-heading"><Icon size={22} />{title}</h2>
      <ol className="divide-y divide-gray-100 rounded-2xl border border-gray-200 bg-white">
        {items.map((item, i) => (
          <li key={item.id}>
            <Link href={`/shorts-market/${item.id}`} className="flex items-center gap-3 rounded-2xl p-3 hover:bg-accent-50">
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-black ${rankBadgeStyle(i+1)}`}>{i+1}</span>
              <ThumbImage src={safeThumb(item.thumbnail_url)} alt="" className="h-14 w-10 shrink-0 rounded-lg object-cover" portrait />
              <div className="flex-1">
                <p className="line-clamp-1 text-sm font-bold">{item.title}</p>
                <p className="mt-1 line-clamp-1 text-xs text-gray-500">{item.creator_name}</p>
              </div>
              <span className="flex items-center gap-1 text-xs text-gray-600"><Eye size={14} />{formatViews(item.views)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

export default async function ShortsMarketPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string; tag?: string; q?: string }>;
}) {
  const params = await searchParams;
  const db = getDb();
  const allItems = (db.shorts_market_items ?? []).filter((i) => shortsOnSale(db, i));

  const activeCategory = params.category;
  const activeTag = params.tag;
  const query = params.q?.trim();
  const searchTerm = query?.toLowerCase();

  // ── 필터링된 결과 (그리드용) ─────────────────────────────────────────────
  let filteredItems = allItems;
  if (activeCategory) filteredItems = filteredItems.filter((i) => i.category === activeCategory);
  if (activeTag) filteredItems = filteredItems.filter((i) => i.tags.includes(activeTag));
  if (searchTerm) {
    filteredItems = filteredItems.filter(
      (i) =>
        i.title.toLowerCase().includes(searchTerm) ||
        i.creator_name.toLowerCase().includes(searchTerm) ||
        i.description.toLowerCase().includes(searchTerm) ||
        i.tags.some((t) => t.toLowerCase().includes(searchTerm))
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
  const spotlightCreators: { name: string; videoCount: number; views: number }[] = [];
  [...allItems]
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .forEach((item) => {
      if (!seenCreators.has(item.creator_name) && spotlightCreators.length < 4) {
        seenCreators.add(item.creator_name);
        const count = allItems.filter((i) => i.creator_name === item.creator_name).length;
        spotlightCreators.push({
          name: item.creator_name,
          videoCount: count,
          views: allItems.reduce((sum, i) => i.creator_name === item.creator_name ? sum + i.views : sum, 0),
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
  const footerSettings = marketFooter(db.settings.shorts_market_footer);

  const filtering = !!(activeCategory || activeTag || query);
  const showHighlights = allItems.length > 0 && !filtering;

  function filterUrl(category = "", tag = "") {
    const filters = new URLSearchParams();
    if (category) filters.set("category", category);
    if (tag) filters.set("tag", tag);
    if (query) filters.set("q", query);
    return `/shorts-market${filters.size ? "?" + filters : ""}#videos`;
  }

  return (
    <MarketShell theme={db.settings.tower?.theme} role={currentUser?.role}>
      <main className="market-wrap market-main">
        <MarketHero market="shorts">
          <div className="mb-3"><MarketTabs current="shorts" /></div>
          <form className="market-search" role="search" action="/shorts-market#videos">
            <Search size={19} />
            <input key={query} name="q" type="search" defaultValue={query} placeholder="제목, 태그, 크리에이터" aria-label="숏폼 검색" />
            {activeCategory && <input type="hidden" name="category" value={activeCategory} />}
            {activeTag && <input type="hidden" name="tag" value={activeTag} />}
            <button type="submit" className="brand-primary">검색</button>
          </form>
          {allItems.length > 0 && (
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
              <span>등록 영상 <b>{allItems.length}개</b></span>
              <span>총 조회수 <b>{formatViews(totalViews)}</b></span>
            </div>
          )}
        </MarketHero>

        {!allItems.length && !filtering && <MarketEmpty market="shorts" role={currentUser?.role} />}

        {(allItems.length > 0 || filtering) && (
          <section id="videos" className="scroll-mt-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h2 className="market-heading !mb-0">
                <Film size={22} />{filtering ? "검색 결과" : "전체 영상"} <span>{filteredItems.length}개</span>
              </h2>
              {filtering && <Link href="/shorts-market" className="py-2 text-sm font-semibold text-accent-700">필터 초기화</Link>}
            </div>
            <nav className="market-filters market-rail" aria-label="카테고리">
              <Link href={filterUrl("", activeTag)} aria-current={!activeCategory || undefined}>전체</Link>
              {ALL_CATEGORIES.map(cat => (
                <Link key={cat} href={filterUrl(cat, activeTag)} aria-current={activeCategory === cat || undefined}>{cat}</Link>
              ))}
            </nav>
            <nav className="market-filters market-rail market-tags mt-2" aria-label="태그">
              {[...new Set([...(activeTag ? [activeTag] : []), ...ALL_TAGS])].map(tag => (
                <Link key={tag} href={filterUrl(activeCategory, activeTag === tag ? "" : tag)}
                  aria-current={activeTag === tag || undefined}>{tag}</Link>
              ))}
            </nav>
            {filteredItems.length ? (
              <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
                {filteredItems.map(item => <ShortsCard key={item.id} item={item} />)}
              </div>
            ) : (
              <div className="market-empty mt-6">
                <span><SearchX size={26} /></span>
                <div>
                  <h2>조건에 맞는 영상이 없어요</h2>
                  <p>다른 검색어를 입력하거나 필터를 변경해 보세요.</p>
                </div>
                <Link href="/shorts-market" className="brand-primary">전체 영상 보기</Link>
              </div>
            )}
          </section>
        )}

        {showHighlights && (
          <>
            <section>
              <h2 className="market-heading"><TrendingUp size={22} />인기 숏폼 TOP 5</h2>
              <div className="market-top">
                {top5.map((item, i) => (
                  <Link href={`/shorts-market/${item.id}`} key={item.id}
                    className="group relative aspect-[9/16] overflow-hidden rounded-2xl bg-black">
                    <ThumbImage src={safeThumb(item.thumbnail_url)} alt="" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" portrait />
                    <span className={`absolute left-3 top-3 grid h-8 w-8 place-items-center rounded-full font-black ${rankBadgeStyle(i+1)}`}>{i+1}</span>
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 to-transparent p-3 pt-12 text-white">
                      <p className="line-clamp-2 text-sm font-bold">{item.title}</p>
                      <p className="mt-1 flex items-center gap-1 text-xs"><Eye size={14} />{formatViews(item.views)}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </section>

            <section>
              <h2 className="market-heading"><Users size={22} />신규 크리에이터</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {spotlightCreators.map(creator => (
                  <Link key={creator.name} href={`/shorts-market?q=${encodeURIComponent(creator.name)}#videos`}
                    className="market-card items-center gap-2 p-4 text-center">
                    <span className={`grid h-14 w-14 place-items-center rounded-full bg-gradient-to-br ${creatorGradient(creator.name)} text-xl font-extrabold`}>{creator.name[0]}</span>
                    <span className="text-sm font-bold">{creator.name}</span>
                    <span className="text-xs text-gray-600">영상 {creator.videoCount}개 · 조회 {formatViews(creator.views)}</span>
                  </Link>
                ))}
              </div>
            </section>

            <div className="grid gap-6 md:grid-cols-2">
              {!!monthly.length && <Rankings title="월간 순위" items={monthly} />}
              {!!weekly.length && <Rankings title="주간 순위" items={weekly} />}
            </div>

            {!!categoryBestItems.length && (
              <section>
                <h2 className="market-heading"><Star size={22} />카테고리별 BEST</h2>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {categoryBestItems.map(({ cat, item }) => <ShortsCard key={cat} item={item} />)}
                </div>
              </section>
            )}

            <section>
              <h2 className="market-heading"><Hash size={22} />트렌드 태그</h2>
              <div className="market-filters market-tags">
                {TREND_TAGS.map(tag => <Link key={tag} href={filterUrl("", tag)}>{tag}</Link>)}
              </div>
            </section>
          </>
        )}
      </main>
      <ShortsMarketFooter settings={footerSettings} />
    </MarketShell>
  );
}
