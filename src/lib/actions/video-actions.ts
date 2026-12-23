"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tx } from "../db";
import { requirePartner } from "../auth";
import { genId } from "../crypto";
import { isLink } from "../input";
import { isUploadPath } from "../uploads";
import { youtubeId } from "../youtube";
import { audit, reusePayment } from "../services";
import type { Platform, Video } from "../schema";
import type { ActionState } from "@/components/form";

const now = () => new Date().toISOString();

/** 팔리지 않은 영상만 고칠 수 있다. */
const EDITABLE = ["pending_review", "available", "rejected"];

// === CREATOR: 판매용 영상 등록·수정 (5.2) ===================================
const videoSchema = z.object({
  title: z.string().trim().min(1, "제목을 입력하세요.").max(100, "제목은 100자 이하로 입력하세요."),
  description: z.string().default(""),
  platform: z.enum(["youtube", "instagram", "tiktok"]),
  category_id: z.string().optional(),
  tags: z.string().optional(),
  duration_seconds: z.coerce.number().int().min(1, "영상 길이를 입력하세요.").max(36_000, "영상 길이를 확인하세요."),
  price: z.coerce.number().int().min(1000, "가격은 1,000원 이상으로 입력하세요.").max(100_000_000, "가격은 1억 원 이하로 입력하세요."),
  thumbnail_url: z.string().trim().refine(isLink, "http 또는 https로 시작하는 주소를 입력하세요.").optional(),
  original_video_url: z.string().trim()
    .refine((v) => !v || isUploadPath(v) || isLink(v), "http 또는 https로 시작하는 주소를 입력하세요."),
  preview_video_url: z.string().trim().refine(isLink, "http 또는 https로 시작하는 주소를 입력하세요.").optional(),
  copyright_confirmed: z.literal("on", {
    error: "저작권 보유 확인에 체크해야 합니다.",
  }),
});

export async function createVideoAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const user = await requirePartner();

  const parsed = videoSchema.safeParse({
    title: fd.get("title"),
    description: fd.get("description") ?? "",
    platform: fd.get("platform"),
    category_id: fd.get("category_id") || undefined,
    tags: fd.get("tags") || undefined,
    duration_seconds: fd.get("duration_seconds"),
    price: fd.get("price"),
    thumbnail_url: fd.get("thumbnail_url") || undefined,
    original_video_url: fd.get("original_file") || fd.get("original_video_url") || "",
    preview_video_url: fd.get("preview_video_url") || undefined,
    copyright_confirmed: fd.get("copyright_confirmed"),
  });

  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { ok: false, message: "입력값을 확인하세요.", fieldErrors };
  }
  const d = parsed.data;
  const previewId = youtubeId(d.preview_video_url ?? "");

  const editId = String(fd.get("edit_id") ?? "");
  const result = tx<ActionState>((db) => {
    const old = editId ? db.videos.find((v) => v.id === editId && v.creator_id === user.id) : undefined;
    if (editId && !(old && EDITABLE.includes(old.status))) return { ok: false, message: "이미 팔렸거나 수정할 수 없는 영상입니다." };
    const original = d.original_video_url || old?.original_video_url;
    if (!original) {
      const message = "원본 영상 파일을 올리거나 주소를 입력하세요.";
      return { ok: false, message, fieldErrors: { original_video_url: message } };
    }
    if (original !== old?.original_video_url && isUploadPath(d.original_video_url) && (db.videos.some((v) => v.original_video_url === d.original_video_url)
        || db.shorts_market_items.some((i) => i.original_file === d.original_video_url))) {
      return { ok: false, message: "이미 다른 영상에 쓴 파일입니다. 다시 올려 주세요." };
    }
    // 구독료 활성 시 활성 구독자만 등록 가능 (비즈니스 규칙 4)
    const sub = db.settings.fees.creator;
    if (sub.subscription_enabled) {
      const active =
        user.subscription_active_until &&
        new Date(user.subscription_active_until) > new Date();
      if (!active) {
        return { ok: false, message: "구독이 활성화된 회원만 영상을 등록할 수 있습니다. 구독을 먼저 진행하세요." };
      }
    }

    const fields = {
      title: d.title,
      description: d.description ?? "",
      platform: d.platform as Platform,
      category_id: d.category_id ?? null,
      tags: d.tags ? d.tags.split(",").map((t) => t.trim()).filter(Boolean) : [],
      duration_seconds: d.duration_seconds,
      price: d.price,
      original_video_url: original,
      preview_video_url: d.preview_video_url ?? null,
      thumbnail_url: d.thumbnail_url ?? (previewId ? `https://img.youtube.com/vi/${previewId}/hqdefault.jpg` : null),
      // 관리자 자동승인 설정에 따라 즉시 판매 또는 승인 대기
      // 관리자가 반려하거나 내린 영상은 자동 승인이 켜져 있어도 다시 심사한다.
      status: db.settings.video_auto_approve && (!old || old.status === "available") ? "available" as const : "pending_review" as const,
      reject_reason: null,
      copyright_confirmed: true,
      updated_at: now(),
    };
    const id = old?.id ?? genId();
    // 내용이 달라지면 셀러 스튜디오 승인도 다시 받는다.
    if (old) Object.assign(old, fields, { studio_approved: false, studio_approved_at: undefined });
    else {
      const video: Video = { id, creator_id: user.id, sold_to_user_id: null, sold_at: null, created_at: now(), ...fields };
      db.videos.push(video);
    }
    audit(db, { actorId: user.id, action: old ? "update_video" : "create_video", targetTable: "videos", targetId: id });
    return { ok: true, message: "영상이 등록되었습니다." };
  });

  if (result.ok) {
    revalidatePath("/creator/videos");
    revalidatePath("/shorts-market", "layout");
    redirect("/creator/videos");
  }
  return result;
}

// === CREATOR: 셀러 스튜디오 판매 신청 / 취소 ================================
export async function toggleStudioAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const videoId = String(fd.get("video_id") || "");
  const enable = fd.get("enable") === "1";

  tx((db) => {
    const video = db.videos.find((v) => v.id === videoId && v.creator_id === user.id);
    if (!video) return;
    // 판매 승인(available) 상태 영상만 신청 가능
    if (enable && video.status !== "available") return;
    video.studio_enabled = enable;
    // 취소 시 승인 상태도 초기화
    if (!enable) {
      video.studio_approved = false;
      video.studio_approved_at = undefined;
    }
    video.updated_at = now();
    audit(db, {
      actorId: user.id,
      action: enable ? "studio_request" : "studio_cancel",
      targetTable: "videos",
      targetId: video.id,
    });
  });
  revalidatePath("/creator/videos");
}

// === CREATOR: 구독료 결제 시작 ========================================
export async function startSubscriptionAction(): Promise<void> {
  const user = await requirePartner();
  let pid = "";
  tx((db) => {
    const { subscription_enabled, subscription_amount: amount } = db.settings.fees.creator;
    if (!subscription_enabled || amount <= 0) return;
    const payment = reusePayment(db, {
      userId: user.id,
      paymentType: "subscription",
      amount,
    });
    pid = payment.id;
  });
  redirect(pid ? `/payment/${pid}?next=/creator` : "/creator");
}
