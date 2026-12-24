import { canSubmitWork } from "./participation-rules";
import { isOverdue } from "./service-payment/core";
import type { Database, Notification, Profile } from "./schema";

// ===========================================================================
// 메뉴 숫자와 알림 목록. 숫자는 지금 처리할 일의 수이고, 알림은 상대 계정이 처리한 결과다.
// ===========================================================================

export interface AdminTask {
  /** 숫자를 붙일 메뉴 주소 */
  menu: string;
  href: string;
  label: string;
  count: number;
  amount?: number;
}

export interface Alerts {
  /** 메뉴 주소별 처리할 일의 수 */
  counts: Record<string, number>;
  unread: number;
  items: Pick<Notification, "id" | "text" | "href" | "read" | "created_at">[];
}

const REVIEW_DAYS = 7;
/** 구매자가 결과물을 받고도 오래 확인하지 않은 의뢰인지 */
export const overdueReview = (since: string) => Date.now() - Date.parse(since) > REVIEW_DAYS * 86_400_000;

/** 최고관리자가 처리할 일. 대시보드와 메뉴 숫자가 같은 기준을 쓴다. */
export function adminTasks(db: Database): AdminTask[] {
  const orders = db.service_orders ?? [];
  const deposits = orders.filter((o) => o.status === "awaiting_deposit" && !isOverdue(o));
  const payouts = db.payout_requests.filter((p) => p.status === "requested" || p.status === "approved");
  const manual = db.payments.filter((p) => p.status === "pending" && p.provider === "manual" && p.payment_type !== "service_fee");
  const sum = (rows: { amount?: number; total_amount?: number }[]) => rows.reduce((n, r) => n + (r.amount ?? r.total_amount ?? 0), 0);
  return [
    { menu: "/admin/shorts-market", href: "/admin/shorts-market", label: "숏폼 심사", count: (db.shorts_market_items ?? []).filter((i) => i.status === "pending").length },
    { menu: "/admin/videos", href: "/admin/videos", label: "독점 영상 승인", count: db.videos.filter((v) => v.status === "pending_review").length },
    { menu: "/admin/custom-requests", href: "/admin/custom-requests?filter=pending", label: "맞춤 의뢰 승인", count: (db.custom_requests ?? []).filter((r) => r.status === "pending").length },
    // 구매자 맞춤 의뢰는 구매자가 검수한다. 7일 넘게 답이 없을 때만 관리자가 대신 처리하도록 센다.
    { menu: "/admin/requests", href: "/admin/requests", label: "제작 의뢰 검수", count: db.custom_video_requests.filter((r) => r.status === "submitted" && (!r.custom_request_id || overdueReview(r.updated_at))).length },
    { menu: "/admin/campaigns", href: "/admin/campaigns?status=review", label: "광고 검수", count: db.ad_campaigns.filter((c) => c.status === "admin_review").length },
    { menu: "/admin/campaigns/manage", href: "/admin/campaigns/manage", label: "참여자·결과물 검수",
      count: (db.campaign_participations ?? []).filter((p) => ["applied", "video_submitted", "video_approved", "deploy_submitted"].includes(p.status)).length },
    { menu: "/admin/campaigns/manage", href: "/admin/campaigns/manage", label: "크리에이터 메시지",
      count: new Set((db.campaign_direct_messages ?? []).filter((m) => !m.read && m.from_role === "creator").map((m) => m.participation_id)).size },
    { menu: "/admin/products/orders", href: "/admin/products/orders", label: "상품 발송", count: db.product_orders.filter((o) => o.status === "paid" || o.status === "preparing").length },
    { menu: "/admin/inquiries", href: "/admin/inquiries", label: "회원 문의", count: (db.inquiries ?? []).filter((i) => !i.answer).length },
    { menu: "/admin/payments", href: "/admin/payments", label: "결제 입금 확인", count: manual.length, amount: sum(manual) },
    { menu: "/admin/service-payments", href: "/admin/service-payments", label: "이용대금 입금 확인", count: deposits.length, amount: sum(deposits) },
    { menu: "/admin/service-payments", href: "/admin/service-payments", label: "이용대금 견적 요청", count: orders.filter((o) => o.status === "quote_requested").length },
    { menu: "/admin/payouts", href: "/admin/payouts", label: "출금 신청", count: payouts.length, amount: sum(payouts) },
    { menu: "/admin/studio", href: "/admin/studio", label: "셀러 스튜디오 신청", count: db.videos.filter((v) => v.studio_enabled && !v.studio_approved).length },
  ];
}

function creatorCounts(db: Database, id: string): Record<string, number> {
  const work = (db.campaign_participations ?? []).filter((p) => p.creator_id === id);
  const messages = new Set((db.campaign_direct_messages ?? [])
    .filter((m) => m.creator_id === id && !m.read && m.from_role !== "creator").map((m) => m.participation_id));
  return {
    "/creator/campaigns": work.filter((p) => canSubmitWork(p) || messages.has(p.id)).length,
    "/creator/requests": db.custom_video_requests.filter((r) => r.assigned_creator_id === id && (r.status === "in_progress" || r.status === "revision_requested")).length,
    "/creator/service-payment": (db.service_orders ?? []).filter((o) => o.user_id === id && o.status === "awaiting_deposit" && !isOverdue(o)).length,
  };
}

function buyerCounts(db: Database, id: string): Record<string, number> {
  const waiting = new Set(db.custom_video_applications.filter((a) => a.status === "applied").map((a) => a.request_id));
  return {
    "/buyer/custom-requests": db.custom_video_requests.filter((r) => r.buyer_id === id && r.custom_request_id
      && (r.status === "submitted" || (r.status === "open" && waiting.has(r.id)))).length,
    "/buyer/orders": db.product_orders.filter((o) => o.buyer_id === id && o.status === "shipped").length,
  };
}

export function alertsFor(db: Database, user: Profile): Alerts {
  if (user.role === "admin") {
    const tasks = adminTasks(db).filter((t) => t.count > 0);
    const counts: Record<string, number> = {};
    for (const t of tasks) counts[t.menu] = (counts[t.menu] ?? 0) + t.count;
    return {
      counts,
      unread: tasks.reduce((n, t) => n + t.count, 0),
      items: tasks.map((t) => ({ id: t.label, text: `${t.label} ${t.count}건`, href: t.href, read: false, created_at: "" })),
    };
  }
  const mine = (db.notifications ?? []).filter((n) => n.user_id === user.id).reverse();
  return {
    counts: user.role === "creator" ? creatorCounts(db, user.id) : buyerCounts(db, user.id),
    unread: mine.filter((n) => !n.read).length,
    items: mine.slice(0, 30).map(({ id, text, href, read, created_at }) => ({ id, text, href, read, created_at })),
  };
}
