import { genId } from "./crypto";
import { pgReview } from "./payment/provider";
import { restoreGifts } from "./payment/membership";
import type { Payment } from "./schema";
import { addBuyerPointTx, addWalletTx, audit, notify } from "./services";
import type { CustomRequest, CustomRequestStatus, CustomVideoRequest, Database, Profile, SocialPlatform } from "./schema";

// ===========================================================================
// 구매자 맞춤 의뢰(custom_requests)와 크리에이터 제작 의뢰(custom_video_requests)를
// 잇는 규칙. 모두 tx() 안에서 호출한다.
//   관리자 승인 -> 크리에이터에게 공개 -> 신청 -> 구매자가 선정(포인트 예치)
//   -> 결과물 제출 -> 구매자 승인(크리에이터 정산) 또는 수정 요청
// ===========================================================================

const now = () => new Date().toISOString();
const PLATFORMS: Record<string, SocialPlatform> = { YouTube: "youtube", Instagram: "instagram", TikTok: "tiktok", Facebook: "facebook" };
const SECONDS: Record<string, number> = { "15초 이하": 15, "30초": 30, "60초": 60, "90초 이상": 90, "15~30초": 30, "30~60초": 60 };

export function linkedRequest(db: Database, customRequestId: string): CustomVideoRequest | undefined {
  return db.custom_video_requests.find((r) => r.custom_request_id === customRequestId);
}

function setOriginStatus(db: Database, req: CustomVideoRequest, status: CustomRequestStatus) {
  const origin = db.custom_requests?.find((r) => r.id === req.custom_request_id);
  if (!origin) return;
  origin.status = status;
  origin.updatedAt = now();
}

/**
 * 크리에이터 화면에 넘길 의뢰. 상세 가이드와 첨부는 선정된 작업자에게만 담는다.
 * 예전에 공개한 의뢰는 설명에 상세 가이드가 합쳐져 있어 다른 크리에이터에게는 지우고 보낸다.
 */
export function requestForCreator(db: Database, req: CustomVideoRequest, creatorId: string): CustomVideoRequest {
  if (req.assigned_creator_id === creatorId && req.status === "revision_requested") {
    const last = db.custom_video_deliveries.filter((d) => d.request_id === req.id).at(-1);
    req = { ...req, review_note: last?.review_note };
  }
  const origin = db.custom_requests?.find((r) => r.id === req.custom_request_id);
  if (!origin) return req;
  const detail = origin.detailDescription?.trim() ?? "";
  if (req.assigned_creator_id === creatorId) {
    return { ...req, private_brief: detail || origin.attachments?.length ? { detail, attachments: origin.attachments ?? [] } : undefined };
  }
  if (!detail || !req.description || detail === origin.publicDescription.trim()) return req;
  return { ...req, description: req.description.replace(`${origin.publicDescription}\n${origin.detailDescription}`, origin.publicDescription) };
}

/** 승인한 의뢰를 크리에이터에게 공개한다. 담당자 연락처와 비공개 가이드는 넘기지 않는다. */
export function publishCustomRequest(db: Database, origin: CustomRequest): void {
  const lines = [
    origin.publicDescription,
    `플랫폼: ${origin.platforms.join(", ")}`,
    `영상 길이와 비율: ${origin.videoLength} / ${origin.videoRatio}`,
    `납품 수량: ${origin.deliveryCount}`,
    `예산: ${origin.budgetAmount ? origin.budgetAmount.toLocaleString("ko-KR") + "원" : origin.budgetRange}`,
    origin.mustInclude && `꼭 넣을 내용: ${origin.mustInclude}`,
    origin.mustExclude && `피할 내용: ${origin.mustExclude}`,
  ];
  db.custom_video_requests.push({
    id: genId(),
    custom_request_id: origin.id,
    buyer_id: origin.buyerId,
    assigned_creator_id: null,
    title: origin.title,
    requirements: origin.publicDescription,
    description: lines.filter(Boolean).join("\n"),
    reference_url: origin.referenceUrls.find((url) => /^https?:\/\//i.test(url)) ?? null,
    platform: origin.platforms.map((p) => PLATFORMS[p]).find(Boolean) ?? "instagram",
    duration_seconds: SECONDS[origin.videoLength] ?? 60,
    budget: origin.budgetAmount ?? 0,
    due_date: origin.deadline || null,
    is_public: true,
    designated_creator_id: null,
    status: "open",
    requester_company: origin.brandName,
    created_at: now(),
    updated_at: now(),
  });
  origin.status = "approved";
  notify(db, origin.buyerId, `[${origin.title}] 의뢰가 승인되어 크리에이터에게 공개되었습니다.`, "/buyer/custom-requests");
  origin.applicantCount = 0;
  origin.updatedAt = now();
}

export type SelectResult = "ok" | "invalid" | "points" | "inactive";

/** 작업자 선정. 맞춤 의뢰는 제안 금액을 구매자 포인트에서 예치한다. */
export function selectCreator(db: Database, actor: Profile, applicationId: string, payment?: Payment): SelectResult {
  const app = db.custom_video_applications.find((a) => a.id === applicationId && a.status === "applied");
  const req = db.custom_video_requests.find((r) => r.id === app?.request_id);
  if (!app || !req || req.status !== "open") return "invalid";
  // 관리자는 구매자 포인트를 대신 쓸 수 없다.
  const allowed = req.buyer_id === actor.id || (actor.role === "admin" && !req.custom_request_id);
  if (!allowed) return "invalid";
  // 신청한 뒤 정지되거나 탈퇴한 크리에이터에게는 맡기지 않는다.
  const creator = db.profiles.find((p) => p.id === app.creator_id);
  if (creator?.status !== "active" || !creator.is_partner) return "inactive";

  if (req.custom_request_id) {
    const price = app.proposed_price ?? req.budget;
    if (!Number.isSafeInteger(price) || price <= 0) return "invalid";
    if (pgReview()) {
      if (!payment || payment.status !== "paid" || payment.user_id !== actor.id || payment.payment_type !== "request_escrow" ||
          payment.amount !== price || payment.metadata_json.application_id !== app.id || payment.metadata_json.request_id !== req.id) return "invalid";
      req.payment_id = payment.id;
    } else {
      const balance = db.buyer_wallets?.find((w) => w.buyer_id === req.buyer_id)?.point_balance ?? 0;
      if (balance < price) return "points";
      addBuyerPointTx(db, { buyerId: req.buyer_id, type: "spend", amount: -price, memo: `맞춤 의뢰 작업비 예치: ${req.title}` });
    }
    req.escrow_amount = price;
    req.fee_rate = db.settings.custom_request_fee_rate ?? 0; // 이후 정책이 바뀌어도 선정 당시 수수료를 적용한다.
    setOriginStatus(db, req, "in_progress");
  }
  for (const other of db.custom_video_applications) {
    if (other.request_id !== req.id || other.status !== "applied") continue;
    const chosen = other.id === app.id;
    other.status = chosen ? "accepted" : "rejected";
    notify(db, other.creator_id, chosen ? `[${req.title}] 제작 의뢰의 작업자로 선정되었습니다.` : `[${req.title}] 다른 크리에이터가 선정되었습니다.`, "/creator/requests?tab=my");
  }
  req.assigned_creator_id = app.creator_id;
  req.status = "in_progress";
  req.updated_at = now();
  audit(db, { actorId: actor.id, action: "accept_application", targetTable: "custom_video_requests", targetId: req.id });
  return "ok";
}

export function reviewDelivery(db: Database, actor: Profile, deliveryId: string, decision: string, note = ""): boolean {
  const delivery = db.custom_video_deliveries.find((d) => d.id === deliveryId && d.status === "submitted");
  const req = db.custom_video_requests.find((r) => r.id === delivery?.request_id);
  if (!delivery || !req || req.status !== "submitted") return false;
  if (actor.role !== "admin" && req.buyer_id !== actor.id) return false;
  // 예전에는 배정 없이도 제출할 수 있었다. 그런 의뢰는 제출한 크리에이터를 작업자로 본다.
  const creatorId = req.assigned_creator_id ??= delivery.creator_id;

  if (decision === "revision") {
    delivery.status = req.status = "revision_requested";
    delivery.review_note = note.trim().slice(0, 1000) || null;
    notify(db, creatorId, `[${req.title}] 수정 요청을 받았습니다.`, "/creator/requests?tab=my");
  } else if (decision === "approve") {
    delivery.status = "approved";
    req.status = "completed";
    const accepted = db.custom_video_applications.find((a) => a.request_id === req.id && a.status === "accepted");
    const price = req.escrow_amount ?? accepted?.proposed_price ?? req.budget;
    const fee = Math.floor((price * (req.fee_rate ?? 0)) / 100);
    addWalletTx(db, {
      userId: creatorId,
      type: "custom_video",
      amount: price - fee,
      status: "available",
      relatedTable: "custom_video_requests",
      relatedId: req.id,
      memo: `제작 의뢰 완료 정산: ${req.title}${fee ? ` (수수료 ${req.fee_rate}% ${fee.toLocaleString("ko-KR")}원 제외)` : ""}`,
    });
    // 예전 방식은 예산 전액을 먼저 결제했다. 더 낮은 금액으로 끝나면 차액을 돌려준다.
    const prepaid = !req.custom_request_id && db.payments.some((p) => p.id === req.payment_id && p.status === "paid") ? req.budget - price : 0;
    if (prepaid > 0) {
      const memo = `제작 의뢰 차액 환불: ${req.title}`;
      if (db.profiles.some((p) => p.id === req.buyer_id && p.role === "buyer")) addBuyerPointTx(db, { buyerId: req.buyer_id, type: "refund", amount: prepaid, memo });
      else addWalletTx(db, { userId: req.buyer_id, type: "adjustment", amount: prepaid, status: "available", relatedTable: "custom_video_requests", relatedId: req.id, memo });
    }
    setOriginStatus(db, req, "completed");
    notify(db, creatorId, `[${req.title}] 결과물이 승인되어 ${(price - fee).toLocaleString("ko-KR")}원이 적립되었습니다.`, "/creator/wallet");
    if (actor.id !== req.buyer_id) notify(db, req.buyer_id, `[${req.title}] 운영팀이 결과물을 확인해 의뢰를 완료했습니다.`, "/buyer/custom-requests");
  } else return false;
  delivery.updated_at = req.updated_at = now();
  audit(db, { actorId: actor.id, action: `${decision}_delivery`, targetTable: "custom_video_requests", targetId: req.id });
  return true;
}

/** 구매자는 작업자 선정 전까지, 관리자는 완료 전까지 취소할 수 있다. 예치금은 돌려준다. */
export function cancelCustomRequest(db: Database, actor: Profile, id: string): boolean {
  const origin = db.custom_requests?.find((r) => r.id === id);
  if (!origin || (actor.role !== "admin" && origin.buyerId !== actor.id)) return false;
  const cancellable: CustomRequestStatus[] = actor.role === "admin" ? ["pending", "approved", "in_progress"] : ["pending", "approved"];
  if (!cancellable.includes(origin.status)) return false;
  const req = linkedRequest(db, id);
  const refunded = !!req?.escrow_amount;
  if (req) {
    if (req.escrow_amount) {
      const bill = db.payments.find(p => p.id === req.payment_id && p.payment_type === "request_escrow");
      if (bill) {
        if (bill.status !== "paid") return false;
        restoreGifts(db, bill);
        bill.status = "refunded";
        bill.metadata_json.refunded_at = now();
      } else {
        addBuyerPointTx(db, { buyerId: req.buyer_id, type: "refund", amount: req.escrow_amount, memo: `맞춤 의뢰 취소 환불: ${req.title}` });
      }
      req.escrow_amount = 0;
    }
    req.status = "cancelled";
    req.updated_at = now();
    const involved = new Set(db.custom_video_applications
      .filter((a) => a.request_id === req.id && ["applied", "accepted"].includes(a.status)).map((a) => a.creator_id));
    for (const creator of involved) notify(db, creator, `[${req.title}] 제작 의뢰가 취소되었습니다.`, "/creator/requests?tab=my");
    for (const app of db.custom_video_applications) {
      if (app.request_id === req.id && app.status === "applied") app.status = "cancelled";
    }
  }
  origin.status = "cancelled";
  if (actor.role === "admin") notify(db, origin.buyerId, `[${origin.title}] 운영팀이 의뢰를 취소했습니다.${refunded ? " 예치한 작업비를 환불했습니다." : ""}`, "/buyer/custom-requests");
  origin.updatedAt = now();
  audit(db, { actorId: actor.id, action: "cancel_custom_request", targetTable: "custom_requests", targetId: id });
  return true;
}

/** 크리에이터 결과물 제출. 선정된 본인이 작업 중일 때만 받는다. */
export function deliverRequest(db: Database, creator: Profile, requestId: string, videoUrl: string, message?: string): "ok" | "missing" | "forbidden" | "closed" {
  const req = db.custom_video_requests.find((r) => r.id === requestId);
  if (!req) return "missing";
  if (req.assigned_creator_id !== creator.id) return "forbidden";
  if (!["in_progress", "revision_requested"].includes(req.status)) return "closed";
  db.custom_video_deliveries.push({
    id: genId(),
    request_id: req.id,
    creator_id: creator.id,
    video_url: videoUrl,
    message: message || null,
    status: "submitted",
    created_at: now(),
    updated_at: now(),
  });
  req.submitted_video_url = videoUrl;
  notify(db, req.buyer_id, `[${req.title}] 결과물이 도착했습니다. 확인하고 승인해 주세요.`, "/buyer/custom-requests");
  req.status = "submitted";
  req.updated_at = now();
  return "ok";
}
