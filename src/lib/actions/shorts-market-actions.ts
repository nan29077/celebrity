"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tx } from "../db";
import { genId } from "../crypto";
import { isUploadPath } from "../uploads";
import { youtubeId } from "../youtube";
import { requirePartner, requireAdmin, getCurrentUser } from "../auth";
import { audit } from "../services";
import { buyShorts, buyVideo, type MarketKind } from "../market-purchase";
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
  description: z.string().min(5, "설명을 입력하세요.").max(200),
  detail_description: z.string().max(2000).optional(),
  youtube_url: z.string().url("올바른 YouTube URL을 입력하세요."),
  category: z.enum([
    "스포츠", "오락", "유머", "음악", "게임",
    "뷰티/패션", "푸드", "여행", "교육", "테크/IT",
    "반려동물", "자연/아웃도어",
  ] as [ShortsMarketCategory, ...ShortsMarketCategory[]]),
  tags: z.string().optional(), // "#태그1 #태그2" 형식
  original_file: z.string().refine((v) => isUploadPath(v), "구매자가 내려받을 원본 영상 파일을 올려 주세요."),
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
  const videoId = youtubeId(d.youtube_url);
  if (!videoId) {
    return { ok: false, message: "YouTube URL에서 영상 ID를 추출할 수 없습니다. YouTube Shorts 또는 일반 YouTube URL을 입력해주세요." };
  }

  const rawTags = d.tags ?? "";
  const tags = rawTags
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0)
    .map((t) => (t.startsWith("#") ? t : `#${t}`));

  const item: ShortsMarketItem = {
    id: genId(),
    creator_id: user.id,
    creator_name: displayName(user),
    title: d.title,
    description: d.description,
    detail_description: d.detail_description ?? "",
    youtube_url: d.youtube_url,
    embed_url: `https://www.youtube.com/embed/${videoId}?rel=0&modestbranding=1`,
    thumbnail_url: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    original_file: d.original_file,
    category: d.category,
    tags,
    price: d.price,
    views: 0,
    status: "pending",
    reject_reason: null,
    admin_memo: null,
    approved_at: null,
    rejected_at: null,
    created_at: now(),
    updated_at: now(),
  };

  const added = tx((db) => {
    if (!db.shorts_market_items) db.shorts_market_items = [];
    if (fileInUse(db, item.original_file)) return false;
    db.shorts_market_items.push(item);
    return true;
  });
  if (!added) return { ok: false, message: "이미 다른 숏폼에 쓴 파일입니다. 다시 올려 주세요." };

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
      item.approved_at = now();
      item.rejected_at = null;
      item.reject_reason = null;
      item.updated_at = now();
      audit(db, { actorId: admin.id, action: "approve_shorts_market", targetTable: "shorts_market_items", targetId: item.id });
    }
    return true;
  });
  if (!approved) return { ok: false, message: "원본 파일이 없는 숏폼은 승인할 수 없습니다. 크리에이터가 파일을 올린 뒤 승인해 주세요." };

  return { ok: true, message: "승인되었습니다." };
}

// 관리자 숏츠 거절
const rejectSchema = z.object({
  id: z.string().min(1),
  reject_reason: z.string().min(1, "거절 사유를 입력하세요."),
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
      item.status = "rejected";
      item.reject_reason = parsed.data.reject_reason;
      item.rejected_at = now();
      item.approved_at = null;
      item.updated_at = now();
      audit(db, { actorId: admin.id, action: "reject_shorts_market", targetTable: "shorts_market_items", targetId: item.id });
    }
  });

  return { ok: true, message: "거절 처리되었습니다." };
}

/** 숏폼 또는 독점 영상 구매. 결제 규칙은 market-purchase.ts에 있다. */
export async function purchaseMarketAction(kind: MarketKind, id: string): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "로그인이 필요합니다." };
  if (user.status !== "active") return { ok: false, message: "이용이 제한된 계정입니다." };
  const result = tx((db) => (kind === "video" ? buyVideo : buyShorts)(db, user, String(id)));
  if (!result.ok) return { ok: false, message: result.message };
  revalidatePath("/shorts-market", "layout");
  revalidatePath("/buyer", "layout");
  revalidatePath("/creator", "layout");
  return { ok: true, message: "구매가 완료되었습니다." };
}
