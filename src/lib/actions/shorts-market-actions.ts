"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tx } from "../db";
import { genId } from "../crypto";
import { isUploadPath } from "../uploads";
import { youtubeId } from "../youtube";
import { requirePartner, requireAdmin, getCurrentUser } from "../auth";
import { audit, createPayment, notify } from "../services";
import { pgReview } from "../payment/provider";
import { buyShorts, buyVideo, shortsOnSale, shortsReady, videoOnSale, videoReady, type MarketKind } from "../market-purchase";
import type { MarketQuote } from "../market-checkout";
import { displayName } from "../schema";
import type {
  Database,
  ShortsMarketItem,
  ShortsMarketCategory,
} from "../schema";
import type { ActionState } from "@/components/form";

const now = () => new Date().toISOString();

// 크리에이터 숏츠 등록 신청
const submitSchema = z.object({
  title: z.string().min(2, "제목은 2자 이상이어야 합니다.").max(100),
  description: z.string().min(5, "한 줄 설명은 5자 이상 입력하세요.").max(200),
  detail_description: z.string().max(2000).optional(),
  youtube_url: z.string(),
  category: z.enum([
    "스포츠", "오락", "유머", "음악", "게임",
    "뷰티/패션", "푸드", "여행", "교육", "테크/IT",
    "반려동물", "자연/아웃도어",
  ] as [ShortsMarketCategory, ...ShortsMarketCategory[]]),
  tags: z.string().optional(), // "#태그1 #태그2" 형식
  original_file: z.string(),
  price: z.coerce.number().int("가격은 원 단위로 입력하세요.").min(1000, "최소 1,000원 이상이어야 합니다.").max(500000),
});

export async function submitShortsMarketAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await requirePartner();

  const parsed = submitSchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description"),
    detail_description: formData.get("detail_description"),
    youtube_url: formData.get("youtube_url"),
    category: formData.get("category"),
    tags: formData.get("tags"),
    original_file: formData.get("original_file") ?? "",
    price: formData.get("price"),
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  const d = parsed.data;
  const editId = String(formData.get("edit_id") ?? "");
  const videoId = youtubeId(d.youtube_url);

  const tags = (d.tags ?? "")
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .map((t) => (t.startsWith("#") ? t : `#${t}`));

  const error = tx((db) => {
    db.shorts_market_items ??= [];
    const old = editId ? db.shorts_market_items.find((i) => i.id === editId && i.creator_id === user.id) : undefined;
    if (editId && !old) return "수정할 숏폼을 찾을 수 없습니다.";
    // 미리보기 영상이 따로 있는 숏폼은 YouTube 주소 없이도 팔 수 있다.
    if (!videoId && (d.youtube_url.trim() || !old?.preview_url)) return "YouTube 주소를 확인해 주세요. Shorts 또는 일반 동영상 주소를 입력할 수 있습니다.";
    const file = d.original_file || old?.original_file;
    if (!isUploadPath(file)) return "구매자가 내려받을 원본 영상 파일을 올려 주세요.";
    if (file !== old?.original_file && fileInUse(db, file)) return "이미 다른 숏폼에 쓴 파일입니다. 다시 올려 주세요.";
    const fields = {
      title: d.title,
      description: d.description,
      detail_description: d.detail_description ?? "",
      original_file: file,
      category: d.category,
      tags,
      price: d.price,
      // 내용이 달라지면 다시 심사한다.
      status: "pending" as const,
      reject_reason: null,
      updated_at: now(),
      ...(videoId && {
        youtube_url: d.youtube_url.trim(),
        embed_url: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
        ...(!old?.preview_url && { thumbnail_url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` }),
      }),
    };
    if (old) Object.assign(old, fields);
    else {
      const item: ShortsMarketItem = {
        id: genId(), creator_id: user.id, creator_name: displayName(user), views: 0, admin_memo: null,
        approved_at: null, rejected_at: null, created_at: now(), youtube_url: "", embed_url: "", thumbnail_url: "", ...fields,
      };
      db.shorts_market_items.push(item);
    }
    audit(db, { actorId: user.id, action: old ? "update_shorts_market" : "submit_shorts_market", targetTable: "shorts_market_items", targetId: old?.id });
    return null;
  });
  if (error) return { ok: false, message: error };

  revalidatePath("/creator/shorts-market");
  revalidatePath("/shorts-market", "layout");
  redirect("/creator/shorts-market");
}

function fileInUse(db: Database, file: string | null | undefined): boolean {
  return !!file && (db.shorts_market_items.some((i) => i.original_file === file) || db.videos.some((v) => v.original_video_url === file));
}

/** 크리에이터: 등록한 숏폼의 원본 파일을 넣거나 바꾼다. 판매 내용이 달라지므로 다시 심사한다. */
export async function setShortsFileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requirePartner();
  const file = formData.get("original_file");
  if (!isUploadPath(file)) return { ok: false, message: "파일을 먼저 올려 주세요." };
  const saved = tx((db) => {
    const item = db.shorts_market_items?.find((i) => i.id === formData.get("id") && i.creator_id === user.id);
    if (!item || fileInUse(db, file)) return false;
    item.original_file = file;
    item.status = "pending";
    item.reject_reason = null;
    item.updated_at = now();
    audit(db, { actorId: user.id, action: "set_shorts_file", targetTable: "shorts_market_items", targetId: item.id });
    return true;
  });
  if (!saved) return { ok: false, message: "파일을 저장하지 못했습니다. 다시 올려 주세요." };
  revalidatePath("/creator/shorts-market");
  revalidatePath("/shorts-market");
  return { ok: true, message: "원본 파일을 저장하고 심사를 요청했습니다." };
}

/** 크리에이터: 자기 숏폼이나 독점 영상의 판매를 잠시 멈추거나 다시 시작한다. */
export async function toggleSaleAction(formData: FormData): Promise<void> {
  const user = await requirePartner();
  const id = String(formData.get("item_id") || "");
  const paused = formData.get("paused") === "1";
  tx((db) => {
    const shorts = db.shorts_market_items?.find((i) => i.id === id && i.creator_id === user.id && i.status === "approved");
    const item = shorts ?? db.videos.find((v) => v.id === id && v.creator_id === user.id && v.status === "available");
    if (!item) return;
    item.paused = paused;
    item.updated_at = now();
    audit(db, { actorId: user.id, action: paused ? "pause_sale" : "resume_sale", targetTable: shorts ? "shorts_market_items" : "videos", targetId: id });
  });
  revalidatePath("/creator", "layout");
  revalidatePath("/shorts-market", "layout");
}

// 관리자 숏츠 승인
export async function approveShortsMarketAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = formData.get("id") as string;
  if (!id) return { ok: false, message: "ID가 없습니다." };

  const approved = tx((db) => {
    const item = db.shorts_market_items?.find((i) => i.id === id);
    if (item && !item.original_file) return false;
    if (item) {
      item.status = "approved";
      notify(db, item.creator_id, `[${item.title}] 숏폼이 승인되어 마켓에 공개되었습니다.`, "/creator/shorts-market");
      item.approved_at = now();
      item.rejected_at = null;
      item.reject_reason = null;
      item.updated_at = now();
      audit(db, { actorId: admin.id, action: "approve_shorts_market", targetTable: "shorts_market_items", targetId: item.id });
    }
    return true;
  });
  if (!approved) return { ok: false, message: "원본 파일이 없는 숏폼은 승인할 수 없습니다. 크리에이터가 파일을 올린 뒤 승인해 주세요." };

  revalidatePath("/shorts-market", "layout");
  revalidatePath("/admin/shorts-market");
  return { ok: true, message: "승인되었습니다." };
}

// 관리자 숏츠 거절
const rejectSchema = z.object({
  id: z.string().min(1),
  reject_reason: z.string().trim().min(1, "거절 사유를 입력하세요.").max(500, "거절 사유는 500자 이하로 입력하세요."),
});

export async function rejectShortsMarketAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const admin = await requireAdmin();

  const parsed = rejectSchema.safeParse({
    id: formData.get("id"),
    reject_reason: formData.get("reject_reason"),
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0].message };
  }

  tx((db) => {
    const item = db.shorts_market_items?.find((i) => i.id === parsed.data.id);
    if (item) {
      notify(db, item.creator_id, `[${item.title}] 숏폼 ${item.status === "approved" ? "판매가 중지되었습니다" : "등록이 거절되었습니다"}. 사유: ${parsed.data.reject_reason}`, "/creator/shorts-market");
      item.status = "rejected";
      item.reject_reason = parsed.data.reject_reason;
      item.rejected_at = now();
      item.approved_at = null;
      item.updated_at = now();
      audit(db, { actorId: admin.id, action: "reject_shorts_market", targetTable: "shorts_market_items", targetId: item.id });
    }
  });

  revalidatePath("/shorts-market", "layout");
  revalidatePath("/admin/shorts-market");
  return { ok: true, message: "거절 처리되었습니다." };
}

/** 숏폼 또는 독점 영상 구매. 결제 규칙은 market-purchase.ts에 있다. */
export async function purchaseMarketAction(kind: MarketKind, id: string, confirmed: MarketQuote | null, shownPrice?: number): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "로그인이 필요합니다." };
  if (user.status !== "active") return { ok: false, message: "이용이 제한된 계정입니다." };
  if (pgReview()) {
    const order = tx((db) => {
      if (kind !== "shorts" && kind !== "video") return null;
      const video = db.videos.find(v => v.id === id);
      const short = db.shorts_market_items.find(v => v.id === id);
      const item = kind === "video" ? (videoOnSale(db, video) && videoReady(video) ? video : null)
        : (shortsOnSale(db, short) && shortsReady(short) ? short : null);
      if (!item || item.creator_id === user.id || shownPrice !== item.price || !Number.isSafeInteger(item.price) || item.price < 0) return null;
      if (!item.price) return (kind === "video" ? buyVideo : buyShorts)(db, user, id, confirmed);
      if (kind === "shorts" && db.shorts_market_purchases.some(p => p.item_id === id && p.buyer_id === user.id && p.status === "completed")) return null;
      const existing = db.payments.find(p => p.user_id === user.id && p.payment_type === "market_order" && p.status === "pending" &&
        p.metadata_json.item_id === id && p.metadata_json.kind === kind && p.amount === item.price);
      return existing ?? createPayment(db, { userId: user.id, paymentType: "market_order", amount: item.price,
        metadata: { kind, item_id: id, product_name: item.title } });
    });
    if (!order) return { ok: false, message: "판매 상태나 금액이 변경되었습니다. 다시 확인해 주세요." };
    if ("ok" in order) {
      revalidatePath("/shorts-market", "layout");
      return order.ok ? { ok: true } : order;
    }
    const next = user.role === "buyer" ? "/buyer/purchases" : "/shorts-market";
    redirect(`/payment/${order.id}?next=${next}`);
  }
  const result = tx((db) => (kind === "video" ? buyVideo : buyShorts)(db, user, String(id), confirmed));
  revalidatePath("/shorts-market", "layout");
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/buyer", "layout");
  revalidatePath("/creator", "layout");
  return { ok: true, message: "구매가 완료되었습니다." };
}
