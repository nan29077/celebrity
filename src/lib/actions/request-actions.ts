"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { tx } from "../db";
import { requirePartner, requireRole } from "../auth";
import { reviewDelivery, selectCreator } from "../custom-requests";
import { genId } from "../crypto";
import { audit, createPayment } from "../services";
import type { CustomVideoRequest, Platform } from "../schema";
import type { ActionState } from "@/components/form";

const now = () => new Date().toISOString();

// === BUYER: 제작 의뢰 등록 (5.3) -> 결제 ==============================
const reqSchema = z.object({
  title: z.string().min(1, "제목을 입력하세요."),
  requirements: z.string().min(1, "상세 요구사항을 입력하세요."),
  reference_links: z.string().optional(),
  platform: z.enum(["youtube", "instagram", "tiktok"]),
  category_id: z.string().optional(),
  duration_seconds: z.coerce.number().int().min(1),
  budget: z.coerce.number().int().min(1, "예산을 입력하세요."),
  due_date: z.string().optional(),
  designated_creator_id: z.string().optional(),
  is_public: z.string().optional(),
});

export async function createRequestAction(
  _prev: ActionState,
  fd: FormData
): Promise<ActionState> {
  const user = await requirePartner();
  const parsed = reqSchema.safeParse({
    title: fd.get("title"),
    requirements: fd.get("requirements"),
    reference_links: fd.get("reference_links") || undefined,
    platform: fd.get("platform"),
    category_id: fd.get("category_id") || undefined,
    duration_seconds: fd.get("duration_seconds"),
    budget: fd.get("budget"),
    due_date: fd.get("due_date") || undefined,
    designated_creator_id: fd.get("designated_creator_id") || undefined,
    is_public: fd.get("is_public") || undefined,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { ok: false, message: "입력값을 확인하세요.", fieldErrors };
  }
  const d = parsed.data;

  let pid = "";
  tx((db) => {
    const req: CustomVideoRequest = {
      id: genId(),
      buyer_id: user.id,
      assigned_creator_id: null,
      title: d.title,
      requirements: d.requirements,
      reference_links: d.reference_links ?? null,
      platform: d.platform as Platform,
      category_id: d.category_id ?? null,
      duration_seconds: d.duration_seconds,
      budget: d.budget,
      due_date: d.due_date ?? null,
      attachment_urls: [],
      is_public: d.is_public ? true : !d.designated_creator_id,
      designated_creator_id: d.designated_creator_id ?? null,
      status: "payment_pending",
      payment_id: null,
      created_at: now(),
      updated_at: now(),
    };
    db.custom_video_requests.push(req);
    const payment = createPayment(db, {
      userId: user.id,
      paymentType: "custom_video_order",
      amount: d.budget,
      metadata: { request_id: req.id },
    });
    pid = payment.id;
    audit(db, { actorId: user.id, action: "create_request", targetTable: "custom_video_requests", targetId: req.id });
  });

  redirect(`/payment/${pid}?next=/creator/requests`);
}

// === CREATOR: 의뢰 참여 신청 ==========================================
export async function applyRequestAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requirePartner();
  const requestId = String(fd.get("request_id") || "");
  const message = String(fd.get("proposal_message") || "").trim().slice(0, 1000);
  const price = Number(fd.get("proposed_price"));
  if (!message) return { ok: false, message: "제안 내용을 입력해 주세요." };
  if (!Number.isSafeInteger(price) || price < 1000 || price > 100_000_000) {
    return { ok: false, message: "제안 금액은 1,000원 이상 1억 원 이하로 입력해 주세요." };
  }
  const error = tx((db) => {
    const req = db.custom_video_requests.find((r) => r.id === requestId);
    if (!req || req.status !== "open" || !(req.is_public || req.designated_creator_id === user.id)) return "모집이 끝난 의뢰입니다.";
    if (req.buyer_id === user.id) return "본인이 등록한 의뢰에는 신청할 수 없습니다.";
    if (!req.custom_request_id && price > req.budget) return "이미 결제된 예산을 넘는 금액은 제안할 수 없습니다.";
    if (db.custom_video_applications.some((a) => a.request_id === requestId && a.creator_id === user.id)) return "이미 신청한 의뢰입니다.";
    db.custom_video_applications.push({
      id: genId(),
      request_id: requestId,
      creator_id: user.id,
      proposal_message: message,
      proposed_price: price,
      status: "applied",
      created_at: now(),
    });
    return null;
  });
  refresh();
  return error ? { ok: false, message: error } : { ok: true, message: "신청했습니다." };
}

function refresh() {
  for (const path of ["/creator/requests", "/buyer/custom-requests", "/admin/requests", "/admin/custom-requests"]) revalidatePath(path);
}

// === 의뢰자/관리자: 작업자 선정 ========================================
export async function acceptApplicationAction(fd: FormData): Promise<void> {
  const user = await requireRole("buyer", "creator", "admin");
  const result = tx((db) => selectCreator(db, user, String(fd.get("application_id") || "")));
  refresh();
  if (user.role === "buyer") redirect(`/buyer/custom-requests${result === "ok" ? "?done=selected" : `?error=${result}`}`);
}

// === 의뢰자/관리자: 결과물 검수 (승인/수정요청) =========================
export async function reviewDeliveryAction(fd: FormData): Promise<void> {
  const user = await requireRole("buyer", "creator", "admin");
  tx((db) => reviewDelivery(db, user, String(fd.get("delivery_id") || ""), String(fd.get("decision") || "")));
  refresh();
}
