"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { ActionState } from "@/components/form";
import { getCurrentUser, requireBuyer } from "../auth";
import { tx } from "../db";
import { changeOrderStatus, placeOrder } from "../product-orders";

const schema = z.object({
  broadcastId: z.string(),
  productId: z.string(),
  requestId: z.string().min(16).max(64),
  quantity: z.coerce.number().int().min(1, "수량을 확인하세요.").max(99, "한 번에 99개까지 구매할 수 있습니다."),
  total: z.coerce.number().int(),
  name: z.string().trim().min(1, "받는 분 이름을 입력하세요.").max(40, "받는 분 이름을 확인하세요."),
  phone: z.string().trim().regex(/^[\d-]{9,14}$/, "연락처는 숫자와 -로 입력하세요."),
  zipcode: z.string().trim().regex(/^\d{5}$/, "우편번호 5자리를 입력하세요."),
  address: z.string().trim().min(5, "주소를 입력하세요.").max(200, "주소는 200자 이하로 입력하세요."),
  memo: z.string().trim().max(100, "배송 메모는 100자 이하로 입력하세요."),
});

export async function buyLiveProductAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await getCurrentUser();
  if (user?.role !== "buyer" || user.status !== "active") return { ok: false, message: "구매자 계정으로 로그인해 주세요." };
  const parsed = schema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0].message };

  const error = tx((db) => placeOrder(db, user, { ...parsed.data, options: fd.getAll("option").map(String) }));
  if (error) return { ok: false, message: error };
  revalidatePath("/buyer", "layout");
  revalidatePath("/admin/products", "layout");
  revalidatePath(`/live/${parsed.data.broadcastId}`);
  return { ok: true, message: "주문을 마쳤습니다." };
}

/** 구매자: 발송 전에는 취소하고, 발송된 뒤에는 받았다고 확인한다. */
export async function updateMyOrderAction(fd: FormData): Promise<void> {
  const user = await requireBuyer();
  const cancel = fd.get("status") === "cancelled";
  tx((db) => {
    const order = db.product_orders.find((o) => o.id === fd.get("order_id") && o.buyer_id === user.id);
    if (order?.status === (cancel ? "paid" : "shipped")) changeOrderStatus(db, order, cancel ? "cancelled" : "delivered", user.id);
  });
  revalidatePath("/buyer", "layout");
  revalidatePath("/admin/products", "layout");
}
