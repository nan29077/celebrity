"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { tx } from "../db";
import { requirePartner, requireRole } from "../auth";
import { reviewDelivery, selectCreator } from "../custom-requests";
import { createPayment, notify } from "../services";
import { pgReview } from "../payment/provider";
import { genId } from "../crypto";
import { formatDate } from "../date";
import type { ActionState } from "@/components/form";

const now = () => new Date().toISOString();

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
    if (req.due_date && formatDate(req.due_date) < formatDate(Date.now())) return "납기일이 지난 의뢰입니다.";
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
    notify(db, req.buyer_id, `[${req.title}] 새로운 크리에이터가 작업을 신청했습니다.`, "/buyer/custom-requests");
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
  if (pgReview() && user.role === "buyer") {
    const order = tx(db => {
      const app = db.custom_video_applications.find(a => a.id === fd.get("application_id") && a.status === "applied");
      const req = db.custom_video_requests.find(r => r.id === app?.request_id && r.buyer_id === user.id && r.status === "open");
      if (!app || !req) return null;
      if (!req.custom_request_id) return selectCreator(db, user, app.id);
      const amount = app.proposed_price ?? req.budget;
      if (!Number.isSafeInteger(amount) || amount <= 0) return null;
      if (!db.profiles.some(p => p.id === app.creator_id && p.is_partner && p.status === "active")) return "inactive";
      return db.payments.find(p => p.user_id === user.id && p.payment_type === "request_escrow" && p.status === "pending" &&
        p.metadata_json.application_id === app.id && p.amount === amount) ??
        createPayment(db, { userId: user.id, paymentType: "request_escrow", amount,
          metadata: { application_id: app.id, request_id: req.id, product_name: req.title } });
    });
    if (order && typeof order !== "string") redirect(`/payment/${order.id}?next=/buyer/custom-requests`);
    redirect(`/buyer/custom-requests?${order === "ok" ? "done=selected" : "error=" + (order || "invalid")}`);
  }
  const result = tx((db) => selectCreator(db, user, String(fd.get("application_id") || "")));
  refresh();
  if (user.role === "buyer") redirect(`/buyer/custom-requests${result === "ok" ? "?done=selected" : `?error=${result}`}`);
}

// === 의뢰자/관리자: 결과물 검수 (승인/수정요청) =========================
export async function reviewDeliveryAction(fd: FormData): Promise<void> {
  const user = await requireRole("buyer", "creator", "admin");
  tx((db) => reviewDelivery(db, user, String(fd.get("delivery_id") || ""), String(fd.get("decision") || ""), String(fd.get("reason") || "")));
  refresh();
}
