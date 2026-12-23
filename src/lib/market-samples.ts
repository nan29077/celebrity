import { z } from "zod";
import type { Database, LiveBroadcast, ShortsMarketItem } from "./schema";

const catalogue = z.array(z.object({
  slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title: z.string().trim().min(2).max(100),
  desc: z.string().trim().min(5).max(200),
  liveTitle: z.string().trim().min(2).max(100),
  liveDesc: z.string().trim().min(5),
  category: z.enum([
    "스포츠", "오락", "유머", "음악", "게임", "뷰티/패션", "푸드",
    "여행", "교육", "테크/IT", "반려동물", "자연/아웃도어",
  ]),
  tags: z.array(z.string().trim().min(1)),
  product: z.string().optional(),
})).length(30);

export function sampleShortId(slug: string) {
  return `sample-short-${slug}`;
}

export const liveDemos = new Map([
  ["drip", "홈카페 라이브 · 프리미엄 원두 커피 1kg"],
  ["serum", "스킨케어 라이브 · 데일리 수분 세럼 50ml"],
  ["phones", "테크 라이브 · 무선 블루투스 이어폰 Pro"],
]);

/** 최초 시드와 기존 로컬 DB에 같은 자료를 등록한다. 관리자가 수정한 항목은 보존한다. */
export function addMarketSamples(db: Database, source: unknown) {
  const films = catalogue.parse(source);
  if (new Set(films.map(f => f.slug)).size !== films.length) {
    throw new Error("마켓 영상 경로가 중복됩니다.");
  }
  const creators = db.profiles.filter(p => p.email === "creator@celebrity.test");
  const creator = creators[0];
  if (creators.length !== 1 || creator.role !== "creator" || creator.status !== "active" || !creator.is_partner) {
    throw new Error("마켓 예시를 등록할 테스트 파트너 계정을 확인하세요.");
  }
  const now = new Date().toISOString();
  const common = {
    creator_id: creator.id,
    creator_name: creator.nickname?.trim() || creator.name,
    youtube_url: "",
    embed_url: "",
    created_at: now,
    updated_at: now,
  };
  const shorts: ShortsMarketItem[] = [];
  const replays: LiveBroadcast[] = [];
  const streams: LiveBroadcast[] = [];
  const prices = [3000, 5000, 8000, 10000];
  for (const [index, film] of films.entries()) {
    const media = `/market-media/${film.slug}`;
    const shortId = sampleShortId(film.slug);
    const liveId = `sample-live-${film.slug}`;
    const original = `/uploads/market-${film.slug}.mp4`;
    const short = db.shorts_market_items.find(item => item.id === shortId);
    const live = db.live_broadcasts.find(item => item.id === liveId);
    if ((short && short.creator_id !== creator.id) || (live && live.creator_id !== creator.id)
      || db.shorts_market_items.some(item => item.id !== shortId && item.original_file === original)) {
      throw new Error(`기존 마켓 항목과 경로가 겹칩니다. ${film.slug}`);
    }
    if (!short) {
      shorts.push({
        ...common,
        id: shortId,
        title: film.title,
        description: film.desc,
        detail_description: "구매하면 MP4 원본 파일을 내려받을 수 있어요.",
        media_note: "AI 이미지와 자막으로 제작한 숏폼 예시입니다.",
        preview_url: `${media}/short.mp4`,
        thumbnail_url: `${media}/short.webp`,
        original_file: original,
        category: film.category,
        tags: [...new Set(film.tags.map(tag => tag.startsWith("#") ? tag : `#${tag}`))],
        price: prices[index % prices.length],
        views: 0,
        status: "approved",
        approved_at: now,
        reject_reason: null,
        rejected_at: null,
        admin_memo: null,
      });
    }
    const products = film.product ? db.products.filter(p => p.name === film.product) : [];
    if (!live) {
      replays.push({
        ...common,
        id: liveId,
        title: film.liveTitle,
        description: film.liveDesc,
        media_note: "AI 이미지로 제작한 쇼케이스 예시입니다.",
        broadcast_url: `/live/${liveId}`,
        replay_url: `${media}/replay.mp4`,
        thumbnail_url: `${media}/replay.webp`,
        products: products.length === 1 ? [products[0].id] : [],
        status: "ended",
        ended_at: now,
      });
    }
    const title = liveDemos.get(film.slug);
    const id = `live-demo-${film.slug}`;
    if (title && products.length === 1 && !db.live_broadcasts.some(b => b.id === id)) {
      const [product] = products;
      if (product.stock <= 0 || product.display_status !== "displayed" || product.sell_status !== "selling") continue;
      streams.push({
        ...common,
        id, title,
        description: film.liveDesc,
        media_note: "AI 이미지로 제작한 녹화 영상이 반복 재생되는 테스트 라이브입니다.",
        broadcast_url: `/live/${id}`,
        replay_url: `${media}/live.mp4`,
        thumbnail_url: `${media}/product.webp`,
        products: [product.id],
        status: "live",
        started_at: now,
      });
    }
  }
  db.shorts_market_items.push(...shorts);
  db.live_broadcasts.push(...replays, ...streams);
  return { shorts: shorts.length, replays: replays.length, streams: streams.length };
}
