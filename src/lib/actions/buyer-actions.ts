"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, requireBuyer } from "../auth";
import { genId } from "../crypto";
import { tx } from "../db";
import type { ActionState } from "@/components/form";

const now = () => new Date().toISOString();

export async function toggleWishlistAction(fd: FormData): Promise<void> {
  const user = await requireBuyer();
  const id = String(fd.get("id") || "");
  tx((db) => {
    db.buyer_wishlists ??= [];
    const index = db.buyer_wishlists.findIndex((w) => w.buyer_id === user.id && w.video_id === id);
    if (index >= 0) db.buyer_wishlists.splice(index, 1);
    else if (db.shorts_market_items?.some((i) => i.id === id && i.status === "approved")) {
      db.buyer_wishlists.push({ id: genId(), buyer_id: user.id, video_id: id, created_at: now() });
    }
  });
  revalidatePath(`/shorts-market/${id}`);
  revalidatePath("/buyer/wishlist");
}

export async function createInquiryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireBuyer();
  const title = String(fd.get("title") || "").trim();
  const content = String(fd.get("content") || "").trim();
  if (!title || !content) return { ok: false, message: "제목과 내용을 입력해 주세요." };
  if (title.length > 100 || content.length > 2000) return { ok: false, message: "제목은 100자, 내용은 2,000자까지 쓸 수 있습니다." };
  tx((db) => {
    (db.inquiries ??= []).push({ id: genId(), user_id: user.id, title, content, answer: null, answered_at: null, created_at: now() });
  });
  revalidatePath("/buyer/inquiries");
  revalidatePath("/admin/inquiries");
  return { ok: true, message: "문의를 보냈습니다. 답변은 이 화면에서 확인할 수 있습니다." };
}

export async function answerInquiryAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const answer = String(fd.get("answer") || "").trim().slice(0, 2000);
  if (!answer) return;
  tx((db) => {
    const inquiry = db.inquiries?.find((i) => i.id === String(fd.get("id") || ""));
    if (inquiry) Object.assign(inquiry, { answer, answered_at: now() });
  });
  revalidatePath("/buyer/inquiries");
  revalidatePath("/admin/inquiries");
}
