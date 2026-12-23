"use server";

import { requireRole } from "@/lib/auth";
import { getDb, tx } from "@/lib/db";
import { genId } from "@/lib/crypto";
import { cancelCustomRequest, linkedRequest, publishCustomRequest } from "@/lib/custom-requests";
import { formatDate } from "@/lib/date";
import { audit, notify } from "@/lib/services";
import { isWebUrl } from "@/lib/input";
import { MAX_ATTACHMENTS, isAttachmentPath } from "@/lib/uploads";
import type { CustomRequest } from "@/lib/schema";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

const text = (max: number) => z.string().trim().max(max, `${max}자 이하로 입력해 주세요.`);
const list = z.array(z.string().max(60)).max(20);
const requestSchema = z.object({
  brandName: text(100).min(1, "브랜드명을 입력하세요."),
  industry: text(60).min(1, "업종을 선택하세요."),
  websiteUrl: text(2000).refine((v) => !v || isWebUrl(v), "웹사이트 주소는 http 또는 https로 시작해야 합니다.").optional(),
  contactName: text(60).min(1, "담당자 이름을 입력하세요."),
  contactEmail: z.string().trim().max(200).email("담당자 이메일을 확인하세요."),
  contactPhone: text(30).optional(),
  title: text(100).min(1, "의뢰 제목을 입력하세요."),
  purpose: list.min(1, "영상 목적을 선택하세요."),
  platforms: z.array(z.string().refine((v) => ["TikTok", "Instagram", "YouTube", "Facebook"].includes(v), "배포 플랫폼을 확인하세요.")).min(1, "배포 플랫폼을 선택하세요.").max(4),
  category: text(60).min(1, "카테고리를 선택하세요."),
  videoLength: text(30).min(1, "영상 길이를 선택하세요."),
  videoRatio: text(30).min(1, "영상 비율을 선택하세요."),
  deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "납기일을 선택하세요.").refine((v) => v >= formatDate(Date.now()), "납기일은 오늘 이후로 선택하세요."),
  videoStyle: list.min(1, "영상 스타일을 선택하세요."),
  tone: list.min(1, "톤 & 무드를 선택하세요."),
  mustInclude: text(2000).optional(),
  mustExclude: text(2000).optional(),
  referenceUrls: z.array(z.string().trim().refine(isWebUrl, "참고 URL은 http 또는 https로 시작해야 합니다.")).max(3),
  creatorSize: text(60),
  creatorGender: text(30),
  creatorAge: text(30),
  deliveryCount: z.string().regex(/^\d{1,3}$/, "납품 수량을 확인하세요."),
  license: text(30).min(1, "저작권 라이선스를 선택하세요."),
  exclusiveRights: z.boolean(),
  budgetRange: text(30).min(1, "예산 범위를 선택하세요."),
  budgetAmount: z.number().int().min(1000, "예산은 1,000원 이상 입력해 주세요.").max(100_000_000, "예산은 1억 원 이하로 입력해 주세요.").optional(),
  publicDescription: text(1000).min(1, "공개 의뢰 설명을 입력하세요."),
  detailDescription: text(5000),
  attachments: z.array(z.object({ url: z.string().refine(isAttachmentPath), name: text(200) })).max(MAX_ATTACHMENTS).default([]),
}).refine((d) => d.budgetRange !== "직접입력" || d.budgetAmount, "예산 금액을 입력하세요.");

export async function createCustomRequestAction(input: z.input<typeof requestSchema>) {
  const user = await requireRole("buyer");
  const parsed = requestSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const own = getDb().uploads?.filter((u) => u.user_id === user.id).map((u) => u.url) ?? [];
  if (parsed.data.attachments.some((a) => !own.includes(a.url))) return { error: "첨부 파일을 다시 올려 주세요." };

  const now = new Date().toISOString();
  const req: CustomRequest = {
    ...parsed.data,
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
  const admin = await requireRole("admin");
  tx((db) => {
    const req = db.custom_requests?.find((r) => r.id === id);
    // 예전에 승인만 되고 공개되지 않은 의뢰도 다시 공개할 수 있다.
    if (req && (req.status === "pending" || req.status === "approved") && !linkedRequest(db, id)) {
      publishCustomRequest(db, req);
      audit(db, { actorId: admin.id, action: "approve_custom_request", targetTable: "custom_requests", targetId: id });
    }
  });
  refresh();
}

// 관리자: 반려
export async function rejectCustomRequestAction(fd: FormData): Promise<void> {
  const admin = await requireRole("admin");
  const id = String(fd.get("request_id") || "");
  const reason = String(fd.get("reason") || "").trim().slice(0, 500);
  tx((db) => {
    const req = db.custom_requests?.find((r) => r.id === id);
    if (req?.status !== "pending") return;
    req.status = "rejected";
    req.rejectReason = reason || "의뢰 내용을 다시 확인해 주세요.";
    notify(db, req.buyerId, `[${req.title}] 제작 의뢰가 반려되었습니다. 사유: ${req.rejectReason}`, "/buyer/custom-requests");
    audit(db, { actorId: admin.id, action: "reject_custom_request", targetTable: "custom_requests", targetId: id, after: { reason: req.rejectReason } });
    req.updatedAt = new Date().toISOString();
  });
  refresh();
}
