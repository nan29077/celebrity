"use server";

import { requireRole } from "@/lib/auth";
import { tx } from "@/lib/db";
import { genId } from "@/lib/crypto";
import { cancelCustomRequest, linkedRequest, publishCustomRequest } from "@/lib/custom-requests";
import type { CustomRequest } from "@/lib/schema";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createCustomRequestAction(data: Omit<CustomRequest, "id" | "createdAt" | "updatedAt" | "status" | "applicantCount">) {
  const user = await requireRole("buyer");

  if (data.budgetAmount !== undefined && (!Number.isSafeInteger(data.budgetAmount) || data.budgetAmount < 1000)) {
    return { error: "예산은 1,000원 이상 입력해 주세요." };
  }
  const now = new Date().toISOString();
  const req: CustomRequest = {
    ...data,
    id: genId(),
    buyerId: user.id,
    status: "pending",
    applicantCount: 0,
    createdAt: now,
    updatedAt: now,
  };

  tx((db) => {
    if (!db.custom_requests) db.custom_requests = [];
    db.custom_requests.push(req);
  });

  revalidatePath("/buyer/custom-requests");
  redirect("/buyer/custom-requests");
}

function refresh() {
  for (const path of ["/buyer/custom-requests", "/admin/custom-requests", "/admin/requests", "/creator/requests"]) revalidatePath(path);
}

// 구매자: 작업자 선정 전 취소 / 관리자: 완료 전 취소 및 환불
export async function cancelCustomRequestAction(id: string) {
  const user = await requireRole("buyer", "admin");
  tx((db) => cancelCustomRequest(db, user, id));
  refresh();
}

// 관리자: 승인하면 크리에이터에게 공개된다.
export async function approveCustomRequestAction(id: string) {
  await requireRole("admin");
  tx((db) => {
    const req = db.custom_requests?.find((r) => r.id === id);
    // 예전에 승인만 되고 공개되지 않은 의뢰도 다시 공개할 수 있다.
    if (req && (req.status === "pending" || req.status === "approved") && !linkedRequest(db, id)) publishCustomRequest(db, req);
  });
  refresh();
}

// 관리자: 반려
export async function rejectCustomRequestAction(id: string) {
  await requireRole("admin");
  tx((db) => {
    const req = db.custom_requests?.find((r) => r.id === id);
    if (req?.status !== "pending") return;
    req.status = "rejected";
    req.updatedAt = new Date().toISOString();
  });
  refresh();
}
