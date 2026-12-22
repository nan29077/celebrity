"use server";

import { requireRole } from "@/lib/auth";
import { tx } from "@/lib/db";
import { genId } from "@/lib/crypto";
import type { CustomRequest } from "@/lib/schema";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createCustomRequestAction(data: Omit<CustomRequest, "id" | "createdAt" | "updatedAt" | "status" | "applicantCount">) {
  const user = requireRole("buyer");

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

export async function cancelCustomRequestAction(id: string) {
  requireRole("buyer");
  tx((db) => {
    const req = db.custom_requests?.find((r) => r.id === id);
    if (req) {
      req.status = "cancelled";
      req.updatedAt = new Date().toISOString();
    }
  });
  revalidatePath("/buyer/custom-requests");
}

// 관리자: 승인
export async function approveCustomRequestAction(id: string) {
  requireRole("admin");
  tx((db) => {
    const req = db.custom_requests?.find((r) => r.id === id);
    if (req) {
      req.status = "approved";
      req.updatedAt = new Date().toISOString();
    }
  });
  revalidatePath("/admin/custom-requests");
}

// 관리자: 반려
export async function rejectCustomRequestAction(id: string) {
  requireRole("admin");
  tx((db) => {
    const req = db.custom_requests?.find((r) => r.id === id);
    if (req) {
      req.status = "rejected";
      req.updatedAt = new Date().toISOString();
    }
  });
  revalidatePath("/admin/custom-requests");
}
