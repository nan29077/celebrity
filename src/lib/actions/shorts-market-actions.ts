"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tx } from "../db";
import { genId } from "../crypto";
import { isUploadPath } from "../uploads";
import { youtubeId } from "../youtube";
import { requirePartner, requireAdmin, getCurrentUser } from "../auth";
import {
  addBuyerPointTx,
  addPointTx,
  addWalletTx,
  audit,
  ensureBuyerWallet,
  ensurePointWallet,
  ensureWallet,
} from "../services";
import { displayName } from "../schema";
import type {
  Database,
  ShortsMarketItem,
  ShortsMarketCategory,
  ShortsMarketPaymentSource,
  ShortsMarketPurchase,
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
  original_file: z.string().refine((v) => !v || isUploadPath(v), "원본 파일을 다시 올려 주세요."),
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
    original_file: d.original_file || null,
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
  return !!file && db.shorts_market_items.some((i) => i.original_file === file);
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

  tx((db) => {
    const item = db.shorts_market_items?.find((i) => i.id === id);
    if (item) {
      item.status = "approved";
      item.approved_at = now();
      item.rejected_at = null;
      item.reject_reason = null;
      item.updated_at = now();
      audit(db, { actorId: admin.id, action: "approve_shorts_market", targetTable: "shorts_market_items", targetId: item.id });
    }
  });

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

// 숏츠 구매 (지갑 차감 + 구매 기록 + 크리에이터 정산)
export async function purchaseShortsMarketAction(
  _prev: ActionState,
  formData: FormData
): Promise<ActionState> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "로그인이 필요합니다." };
  if (user.status !== "active") {
    return { ok: false, message: "이용이 제한된 계정입니다." };
  }
  // 최고관리자의 마켓 구매는 캠페인 예산에서 차감한다.
  const id = formData.get("id") as string;
  if (!id) return { ok: false, message: "ID가 없습니다." };

  const result = tx<ActionState>((db) => {
    if (!db.shorts_market_purchases) db.shorts_market_purchases = [];

    const item = db.shorts_market_items?.find((i) => i.id === id);
    if (!item || item.status !== "approved") {
      return { ok: false, message: "존재하지 않거나 구매할 수 없는 영상입니다." };
    }
    if (item.creator_id === user.id) {
      return { ok: false, message: "본인이 등록한 영상은 구매할 수 없습니다." };
    }
    // 중복 구매 방지 (환불 건은 재구매 허용)
    const already = db.shorts_market_purchases.find(
      (p) => p.item_id === item.id && p.buyer_id === user.id && p.status === "completed"
    );
    if (already) {
      return { ok: true, message: "이미 구매한 영상입니다. 원본 영상을 열 수 있습니다." };
    }

    const price = item.price;

    // ── 역할별 지갑에서 차감 ────────────────────────────────────────────
    let paidFrom: ShortsMarketPaymentSource;
    if (user.role === "buyer") {
      paidFrom = "buyer_point";
      const bw = ensureBuyerWallet(db, user.id);
      if (bw.point_balance < price) {
        return {
          ok: false,
          message: `포인트가 부족합니다. (보유 ${bw.point_balance.toLocaleString("ko-KR")}P / 필요 ${price.toLocaleString("ko-KR")}P)`,
        };
      }
      addBuyerPointTx(db, {
        buyerId: user.id,
        type: "spend",
        amount: -price,
        memo: `숏폼마켓 구매: ${item.title}`,
      });
    } else if (user.role === "admin") {
      paidFrom = "advertiser_point";
      const pw = ensurePointWallet(db, user.id);
      if (pw.point_balance < price) {
        return {
          ok: false,
          message: `포인트가 부족합니다. (보유 ${pw.point_balance.toLocaleString("ko-KR")}P / 필요 ${price.toLocaleString("ko-KR")}P)`,
        };
      }
      addPointTx(db, {
        advertiserId: user.id,
        type: "spend",
        amount: -price,
        memo: `숏폼마켓 구매: ${item.title}`,
      });
    } else {
      // creator — 수익 지갑의 출금 가능 잔액으로 결제
      paidFrom = "creator_wallet";
      const w = ensureWallet(db, user.id);
      if (w.available_balance < price) {
        return {
          ok: false,
          message: `잔액이 부족합니다. (보유 ${w.available_balance.toLocaleString("ko-KR")}원 / 필요 ${price.toLocaleString("ko-KR")}원)`,
        };
      }
      addWalletTx(db, {
        userId: user.id,
        type: "adjustment",
        amount: -price,
        status: "available",
        relatedTable: "shorts_market_purchases",
        relatedId: item.id,
        memo: `숏폼마켓 구매: ${item.title}`,
      });
    }

    // ── 플랫폼 수수료 차감 후 크리에이터 정산 ──────────────────────────
    const feeRate = db.settings.video_sale_platform_fee_rate ?? 0;
    const platformFee = Math.round((price * feeRate) / 100);
    const creatorPayout = price - platformFee;

    addWalletTx(db, {
      userId: item.creator_id,
      type: "video_sale",
      amount: creatorPayout,
      status: "available",
      relatedTable: "shorts_market_items",
      relatedId: item.id,
      memo: `숏폼마켓 판매 수익: ${item.title}`,
    });

    const purchase: ShortsMarketPurchase = {
      id: genId(),
      item_id: item.id,
      buyer_id: user.id,
      buyer_name: user.name,
      creator_id: item.creator_id,
      amount: price,
      platform_fee: platformFee,
      creator_payout: creatorPayout,
      paid_from: paidFrom,
      status: "completed",
      download_count: 0,
      created_at: now(),
      updated_at: now(),
    };
    db.shorts_market_purchases.push(purchase);

    audit(db, {
      actorId: user.id,
      action: "purchase_shorts_market_item",
      targetTable: "shorts_market_purchases",
      targetId: purchase.id,
    });

    return { ok: true, message: "구매가 완료되었습니다." };
  });

  if (result.ok) {
    revalidatePath("/shorts-market");
    revalidatePath(`/shorts-market/${id}`);
    revalidatePath("/buyer", "layout");
  }
  return result;
}
