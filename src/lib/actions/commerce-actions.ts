"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tx, getDb } from "../db";
import { requirePartner, requireRole } from "../auth";
import { genId } from "../crypto";
import { changeOrderStatus } from "../product-orders";
import { FREE_SHIPPING_FROM } from "../commerce";
import { isLink, isWebUrl, wholeNumber } from "../input";
import { audit, notify } from "../services";
import { youtubeId } from "../youtube";
import { cafe24CreateProduct } from "../cafe24";
import type {
  Product,
  ProductOption,
  ProductCategory,
  CreatorYoutubeChannel,
  CreatorShortsLink,
} from "../schema";
import type { ActionState } from "@/components/form";

const now = () => new Date().toISOString();
// 저장된 키는 화면에 다시 보내지 않는다. 빈칸으로 저장하면 기존 값을 유지한다.
const secret = (fd: FormData, name: string, saved?: string) => String(fd.get(name) || "").trim() || saved || "";

// ===========================================================================
// 최고관리자 — 상품 카테고리 관리
// ===========================================================================
export async function addProductCategoryAction(fd: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const name = String(fd.get("name") || "").trim();
  const parentId = String(fd.get("parent_id") || "").trim() || null;
  if (!name) return;
  tx((db) => {
    const siblings = db.product_categories.filter((c) => c.parent_id === parentId);
    const level = parentId
      ? ((db.product_categories.find((c) => c.id === parentId)?.level ?? 1) + 1)
      : 1;
    const cat: ProductCategory = {
      id: genId(),
      name,
      parent_id: parentId,
      level: Math.min(3, level) as 1 | 2 | 3,
      sort_order: siblings.length,
      is_active: true,
    };
    db.product_categories.push(cat);
    audit(db, { actorId: admin.id, action: "add_product_category", targetTable: "product_categories", targetId: cat.id, after: { name } });
  });
  revalidatePath("/admin/products/categories");
  revalidatePath("/admin/products/new");
}

export async function toggleProductCategoryAction(fd: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = String(fd.get("id") || "");
  tx((db) => {
    const cat = db.product_categories.find((c) => c.id === id);
    if (!cat) return;
    cat.is_active = !cat.is_active;
    audit(db, { actorId: admin.id, action: "toggle_product_category", targetTable: "product_categories", targetId: id, after: { is_active: cat.is_active } });
  });
  revalidatePath("/admin/products/categories");
}

// ===========================================================================
// 최고관리자 — 카페24 연동 설정
// ===========================================================================
export async function saveCafe24SettingsAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const admin = await requireRole("admin");
  const mallId = String(fd.get("mall_id") || "").trim().toLowerCase();
  if (mallId && !/^[a-z0-9_-]{1,40}$/.test(mallId)) return { ok: false, message: "몰 아이디는 영문, 숫자만 입력하세요. (예: myshop)" };
  tx((db) => {
    const saved = db.settings.cafe24;
    db.settings.cafe24 = {
      enabled: fd.get("enabled") === "on",
      mall_id: mallId,
      client_id: String(fd.get("client_id") || "").trim(),
      client_secret: secret(fd, "client_secret", saved?.client_secret),
      access_token: secret(fd, "access_token", saved?.access_token),
      refresh_token: secret(fd, "refresh_token", saved?.refresh_token),
      api_version: String(fd.get("api_version") || "2024-06-01").trim(),
      shop_no: Math.max(1, wholeNumber(fd.get("shop_no"))),
    };
    const rate = wholeNumber(fd.get("default_commission_rate") || 10, 90);
    db.settings.shorts_commerce_default_commission_rate = rate;
    db.settings.updated_at = now();
    db.settings.updated_by = admin.id;
    audit(db, { actorId: admin.id, action: "update_cafe24", targetTable: "settings", after: { enabled: db.settings.cafe24.enabled, mall_id: mallId, default_commission_rate: rate } });
  });
  revalidatePath("/admin/products/cafe24");
  return { ok: true, message: "카페24 연동 설정이 저장되었습니다." };
}

// ===========================================================================
// 최고관리자 — 상품 등록 (카페24 표준 폼)
// ===========================================================================
const productSchema = z.object({
  name: z.string().min(1, "상품명을 입력하세요."),
  product_code: z.string().optional(),
  category_id: z.string().optional(),
  retail_price: z.coerce.number().int().min(0).default(0),
  price: z.coerce.number().int().min(1, "판매가를 1원 이상 입력하세요."),
  supply_price: z.coerce.number().int().min(0).default(0),
  stock: z.coerce.number().int().min(0).default(0),
  summary: z.string().optional(),
  description: z.string().optional(),
  main_image_url: z.string().trim().refine(isLink, "이미지 주소는 http 또는 https로 시작해야 합니다.").optional(),
  additional_image_urls: z.string().optional(),
  shipping_fee_type: z.enum(["free", "fixed", "conditional"]).default("conditional"),
  shipping_fee: z.coerce.number().int().min(0).default(0),
  free_shipping_from: z.coerce.number().int().min(0).default(FREE_SHIPPING_FROM),
  shipping_info: z.string().optional(),
  brand: z.string().optional(),
  manufacturer: z.string().optional(),
  origin: z.string().optional(),
  model_name: z.string().optional(),
  keywords: z.string().optional(),
  option_name: z.string().optional(),
  option_values: z.string().optional(),
  commission_rate: z.coerce.number().int().min(0).max(90).optional(),
  display_status: z.enum(["displayed", "hidden"]).default("displayed"),
  sell_status: z.enum(["selling", "stopped", "soldout"]).default("selling"),
  sync_cafe24: z.string().optional(), // "on"이면 등록 즉시 카페24 동기화
});

/** 등록과 수정이 함께 쓰는 입력 확인 */
function readProduct(fd: FormData) {
  const parsed = productSchema.safeParse({
    name: fd.get("name"),
    product_code: fd.get("product_code") || undefined,
    category_id: fd.get("category_id") || undefined,
    retail_price: fd.get("retail_price") || 0,
    price: fd.get("price"),
    supply_price: fd.get("supply_price") || 0,
    stock: fd.get("stock") || 0,
    summary: fd.get("summary") || undefined,
    description: fd.get("description") || undefined,
    main_image_url: fd.get("main_image_url") || undefined,
    additional_image_urls: fd.get("additional_image_urls") || undefined,
    shipping_fee_type: fd.get("shipping_fee_type") || "conditional",
    shipping_fee: fd.get("shipping_fee") || 0,
    free_shipping_from: fd.get("free_shipping_from") || undefined,
    shipping_info: fd.get("shipping_info") || undefined,
    brand: fd.get("brand") || undefined,
    manufacturer: fd.get("manufacturer") || undefined,
    origin: fd.get("origin") || undefined,
    model_name: fd.get("model_name") || undefined,
    keywords: fd.get("keywords") || undefined,
    option_name: fd.get("option_name") || undefined,
    option_values: fd.get("option_values") || undefined,
    commission_rate: fd.get("commission_rate") || undefined,
    display_status: fd.get("display_status") || "displayed",
    sell_status: fd.get("sell_status") || "selling",
    sync_cafe24: fd.get("sync_cafe24") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { error: { ok: false, message: "입력값을 확인하세요.", fieldErrors } as ActionState };
  }
  const d = parsed.data;

  const options: ProductOption[] = [];
  if (d.option_name && d.option_values) {
    const values = d.option_values.split(",").map((v) => v.trim()).filter(Boolean);
    if (values.length > 0) options.push({ name: d.option_name, values });
  }
  const additional = (d.additional_image_urls || "")
    .split(/[\n,]/).map((u) => u.trim()).filter(isLink);
  const keywords = (d.keywords || "")
    .split(/[\n,]/).map((k) => k.trim()).filter(Boolean);

  return {
    code: (d.product_code || "").trim(),
    stock: d.stock,
    commission: d.commission_rate,
    sync: d.sync_cafe24 === "on",
    fields: {
      name: d.name,
      category_id: d.category_id ?? null,
      retail_price: d.retail_price,
      price: d.price,
      supply_price: d.supply_price,
      options,
      summary: d.summary ?? "",
      description: d.description ?? "",
      main_image_url: d.main_image_url ?? "",
      additional_image_urls: additional,
      shipping_fee_type: d.shipping_fee_type,
      shipping_fee: d.shipping_fee,
      free_shipping_from: d.free_shipping_from,
      shipping_info: d.shipping_info ?? "",
      brand: d.brand ?? null,
      manufacturer: d.manufacturer ?? null,
      origin: d.origin ?? null,
      model_name: d.model_name ?? null,
      keywords,
      display_status: d.display_status,
      sell_status: d.sell_status,
    },
  };
}

export async function createProductAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const admin = await requireRole("admin");
  const input = readProduct(fd);
  if ("error" in input) return input.error!;
  const productId = genId();

  tx((db) => {
    const product: Product = {
      ...input.fields,
      id: productId,
      product_code: input.code || `CLB-${Date.now().toString().slice(-8)}`,
      cafe24_product_no: null,
      stock: input.stock,
      commission_rate: input.commission ?? db.settings.shorts_commerce_default_commission_rate ?? 10,
      cafe24_sync_status: "not_synced",
      cafe24_synced_at: null,
      cafe24_sync_error: null,
      cafe24_mode: null,
      created_at: now(),
      updated_at: now(),
      created_by: admin.id,
    };
    db.products.push(product);
    audit(db, { actorId: admin.id, action: "create_product", targetTable: "products", targetId: product.id });
  });

  // 등록 즉시 카페24 동기화 (옵션 체크 시)
  if (input.sync) await syncProductToCafe24(productId);

  revalidatePath("/admin/products");
  redirect("/admin/products");
}

export async function updateProductAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const admin = await requireRole("admin");
  const input = readProduct(fd);
  if ("error" in input) return input.error!;
  const id = String(fd.get("product_id") || "");
  // 화면을 연 뒤 팔린 수량을 되살리지 않도록 바꾼 만큼만 더하거나 뺀다.
  const change = input.stock - wholeNumber(fd.get("stock_before"));
  const saved = tx((db) => {
    const p = db.products.find((x) => x.id === id);
    if (!p) return false;
    const before = { price: p.price, stock: p.stock, commission_rate: p.commission_rate, sell_status: p.sell_status };
    // 화면에는 첫 번째 옵션만 있으므로 나머지 옵션은 그대로 둔다.
    const options = [...input.fields.options, ...p.options.slice(1)];
    Object.assign(p, input.fields, {
      options,
      product_code: input.code || p.product_code,
      stock: Math.max(0, p.stock + change),
      commission_rate: input.commission ?? p.commission_rate,
      updated_at: now(),
    });
    audit(db, {
      actorId: admin.id, action: "update_product", targetTable: "products", targetId: id, before,
      after: { price: p.price, stock: p.stock, commission_rate: p.commission_rate, sell_status: p.sell_status },
    });
    return true;
  });
  if (!saved) return { ok: false, message: "삭제된 상품입니다." };
  if (input.sync) await syncProductToCafe24(id);

  revalidatePath("/admin/products");
  revalidatePath("/live/[broadcastId]", "page");
  redirect("/admin/products");
}

// 내부 동기화 헬퍼 (액션/직접 호출 공용)
async function syncProductToCafe24(productId: string): Promise<void> {
  const db = getDb();
  const product = db.products.find((p) => p.id === productId);
  if (!product) return;
  // 진행중 표시
  tx((d) => {
    const p = d.products.find((x) => x.id === productId);
    if (p) { p.cafe24_sync_status = "pending"; p.updated_at = now(); }
  });
  const result = await cafe24CreateProduct(db.settings.cafe24, product);
  tx((d) => {
    const p = d.products.find((x) => x.id === productId);
    if (!p) return;
    if (result.ok) {
      p.cafe24_sync_status = "synced";
      p.cafe24_product_no = result.cafe24_product_no;
      p.cafe24_synced_at = now();
      p.cafe24_sync_error = null;
      p.cafe24_mode = result.mode;
    } else {
      p.cafe24_sync_status = "failed";
      p.cafe24_sync_error = result.error;
      p.cafe24_mode = result.mode;
    }
    p.updated_at = now();
    audit(d, { actorId: null, action: "cafe24_sync", targetTable: "products", targetId: productId, after: { ok: result.ok, mode: result.mode } });
  });
}

export async function syncProductToCafe24Action(fd: FormData): Promise<void> {
  await requireRole("admin");
  const id = String(fd.get("product_id") || "");
  if (id) await syncProductToCafe24(id);
  revalidatePath("/admin/products");
}

export async function toggleProductDisplayAction(fd: FormData): Promise<void> {
  await requireRole("admin");
  const id = String(fd.get("product_id") || "");
  tx((db) => {
    const p = db.products.find((x) => x.id === id);
    if (p) { p.display_status = p.display_status === "displayed" ? "hidden" : "displayed"; p.updated_at = now(); }
  });
  revalidatePath("/admin/products");
}

export async function deleteProductAction(fd: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = String(fd.get("product_id") || "");
  tx((db) => {
    db.products = db.products.filter((p) => p.id !== id);
    // 연동된 쇼츠에서도 제거
    for (const s of db.creator_shorts_links) {
      s.linked_product_ids = s.linked_product_ids.filter((pid) => pid !== id);
    }
    for (const b of db.live_broadcasts ?? []) b.products = b.products.filter((pid) => pid !== id);
    audit(db, { actorId: admin.id, action: "delete_product", targetTable: "products", targetId: id });
  });
  revalidatePath("/admin/products");
}

// ===========================================================================
// 크리에이터 — 채널 운영용 유튜브 계정
// ===========================================================================
export async function addYoutubeChannelAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const channelName = String(fd.get("channel_name") || "").trim();
  const channelUrl = String(fd.get("channel_url") || "").trim();
  const handle = String(fd.get("channel_handle") || "").trim() || null;
  const subs = wholeNumber(fd.get("subscriber_count"));
  const desc = String(fd.get("description") || "").trim() || null;
  if (!channelName || !isWebUrl(channelUrl)) return;
  tx((db) => {
    const ch: CreatorYoutubeChannel = {
      id: genId(),
      creator_id: user.id,
      channel_name: channelName,
      channel_url: channelUrl,
      channel_handle: handle,
      subscriber_count: subs,
      description: desc,
      verified_status: "unverified",
      created_at: now(),
      updated_at: now(),
    };
    db.creator_youtube_channels.push(ch);
  });
  revalidatePath("/creator/social");
  revalidatePath("/creator/shorts-commerce");
}

export async function deleteYoutubeChannelAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const id = String(fd.get("id") || "");
  tx((db) => {
    db.creator_youtube_channels = db.creator_youtube_channels.filter(
      (c) => !(c.id === id && c.creator_id === user.id)
    );
    for (const s of db.creator_shorts_links) {
      if (s.channel_id === id) s.channel_id = null;
    }
  });
  revalidatePath("/creator/social");
  revalidatePath("/creator/shorts-commerce");
}

// ===========================================================================
// 크리에이터 — 쇼츠 등록 + 상품 연동
// ===========================================================================
export async function saveShortsLinkAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const user = await requirePartner();
  const editId = String(fd.get("edit_id") || "").trim();
  const shortsUrl = String(fd.get("shorts_url") || "").trim();
  const title = String(fd.get("title") || "").trim();
  const contentNote = String(fd.get("content_note") || "").trim();
  const channelId = String(fd.get("channel_id") || "").trim() || null;
  const videoSource = (String(fd.get("video_source") || "self").trim() === "studio"
    ? "studio" : "self") as "self" | "studio";
  const sourceVideoId = String(fd.get("source_video_id") || "").trim() || null;
  const sourceVideoTitle = String(fd.get("source_video_title") || "").trim() || null;
  const productIds = String(fd.get("product_ids") || "")
    .split(",").map((s) => s.trim()).filter(Boolean);

  if (!shortsUrl) return { ok: false, message: "쇼츠 링크를 입력하세요." };
  if (!youtubeId(shortsUrl)) {
    return { ok: false, message: "유튜브 쇼츠 링크 형식이 아닙니다. https://로 시작하는 영상 주소를 넣어 주세요." };
  }

  const saved = tx((db) => {
    // 유효한 상품 id만 연동
    const validIds = productIds.filter((id) => db.products.some((p) => p.id === id));
    const status = validIds.length > 0 ? "linked" : "draft";
    if (editId) {
      const link = db.creator_shorts_links.find(
        (s) => s.id === editId && s.creator_id === user.id
      );
      if (!link) return false;
      link.shorts_url = shortsUrl;
      link.title = title;
      link.content_note = contentNote;
      link.channel_id = channelId;
      link.linked_product_ids = validIds;
      link.status = status;
      link.video_source = videoSource;
      link.source_video_id = videoSource === "studio" ? sourceVideoId : null;
      link.source_video_title = videoSource === "studio" ? sourceVideoTitle : null;
      link.updated_at = now();
    } else {
      const link: CreatorShortsLink = {
        id: genId(),
        creator_id: user.id,
        channel_id: channelId,
        shorts_url: shortsUrl,
        title,
        content_note: contentNote,
        linked_product_ids: validIds,
        status,
        video_source: videoSource,
        source_video_id: videoSource === "studio" ? sourceVideoId : null,
        source_video_title: videoSource === "studio" ? sourceVideoTitle : null,
        created_at: now(),
        updated_at: now(),
      };
      db.creator_shorts_links.push(link);
    }
    return true;
  });
  if (!saved) return { ok: false, message: "삭제된 쇼츠입니다. 새로 등록해 주세요." };
  revalidatePath("/creator/shorts-commerce");
  return { ok: true, message: "쇼츠가 저장되었습니다." };
}

export async function deleteShortsLinkAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const id = String(fd.get("id") || "");
  tx((db) => {
    db.creator_shorts_links = db.creator_shorts_links.filter(
      (s) => !(s.id === id && s.creator_id === user.id)
    );
  });
  revalidatePath("/creator/shorts-commerce");
}

// ===========================================================================
// 최고관리자 — 쇼츠 커머스 판매/발주/배송 관리
// ===========================================================================
export async function updateOrderShippingAction(fd: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = String(fd.get("order_id") || "");
  const courier = String(fd.get("courier") || "").trim();
  const trackingNo = String(fd.get("tracking_no") || "").trim().slice(0, 40);
  if (!courier || !trackingNo) return;
  tx((db) => {
    const o = db.product_orders.find((x) => x.id === id);
    if (!o || !["paid", "preparing"].includes(o.status)) return; // 취소되거나 이미 발송한 주문은 바꾸지 않는다.
    o.courier = courier;
    o.tracking_no = trackingNo;
    o.status = "shipped";
    o.shipped_at = now();
    o.updated_at = now();
    notify(db, o.buyer_id, `[${o.product_name}] 발송되었습니다. ${courier} ${trackingNo}`, "/buyer/orders");
    audit(db, { actorId: admin.id, action: "order_ship", targetTable: "product_orders", targetId: id });
  });
  revalidatePath("/admin/products/orders");
  revalidatePath("/buyer/orders");
}

export async function setOrderStatusAction(fd: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = String(fd.get("order_id") || "");
  const status = String(fd.get("status") || "") as
    | "paid" | "preparing" | "shipped" | "delivered" | "cancelled";
  if (!["paid", "preparing", "shipped", "delivered", "cancelled"].includes(status)) return;
  tx((db) => {
    const o = db.product_orders.find((x) => x.id === id);
    if (o) changeOrderStatus(db, o, status, admin.id);
  });
  revalidatePath("/admin/products/orders");
  revalidatePath("/buyer/orders");
  revalidatePath("/admin/payments");
  revalidatePath("/admin/service-payments");
  revalidatePath("/live/[broadcastId]", "page");
}

// ===========================================================================
// 최고관리자 — AI스토리(동화 제작 의뢰) 연동 설정
// ===========================================================================
export async function saveAiStorySettingsAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const admin = await requireRole("admin");
  const apiBase = String(fd.get("api_base") || "").trim();
  if (apiBase && !isWebUrl(apiBase)) return { ok: false, message: "API 주소는 http 또는 https로 시작해야 합니다." };
  tx((db) => {
    const saved = db.settings.ai_story;
    db.settings.ai_story = {
      enabled: fd.get("enabled") === "on",
      api_base: apiBase,
      api_key: secret(fd, "api_key", saved?.api_key),
      webhook_secret: secret(fd, "webhook_secret", saved?.webhook_secret),
      auto_import: fd.get("auto_import") === "on",
    };
    db.settings.updated_at = now();
    db.settings.updated_by = admin.id;
    audit(db, { actorId: admin.id, action: "update_ai_story", targetTable: "settings", after: { enabled: db.settings.ai_story.enabled, api_base: apiBase } });
  });
  revalidatePath("/admin/ai-story");
  return { ok: true, message: "AI스토리 연동 설정이 저장되었습니다." };
}
