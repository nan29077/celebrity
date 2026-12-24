import { countsAsEntry } from "./participation-rules";
import { minPayout } from "./payout";
import { audit } from "./services";
import type { Database, Profile } from "./schema";

// ===========================================================================
// 회원 탈퇴 규칙. 받을 돈이나 진행 중인 거래가 남아 있으면 먼저 정리하도록 안내한다.
// 거래 기록은 정산과 분쟁 확인을 위해 남기고 계정만 닫는다. 최고관리자가 회원 관리에서 되돌릴 수 있다.
// ===========================================================================

const now = () => new Date().toISOString();
const won = (amount: number) => amount.toLocaleString("ko-KR");

/** 탈퇴하기 전에 본인이 정리해야 할 일. 비어 있으면 탈퇴할 수 있다. */
export function withdrawalBlocks(db: Database, user: Profile): string[] {
  if (user.role === "admin") return ["최고관리자 계정은 탈퇴할 수 없습니다."];
  const blocks: string[] = [];
  const cards = (db.gift_cards ?? []).filter((c) => c.owner_id === user.id && c.status === "active" && c.balance > 0);
  if (cards.length) blocks.push(`쓰지 않은 상품권이 ${cards.length}장 있습니다. 사용하거나 문의하기로 환불을 요청해 주세요.`);
  if ((db.service_orders ?? []).some((o) => o.user_id === user.id && o.status === "quote_requested")) {
    blocks.push("견적을 기다리는 서비스 이용 신청이 있습니다. 먼저 취소해 주세요.");
  }

  if (user.role === "buyer") {
    const points = db.buyer_wallets?.find((w) => w.buyer_id === user.id)?.point_balance ?? 0;
    if (points > 0) blocks.push(`포인트 ${won(points)}P가 남아 있습니다. 사용하거나 문의하기로 환불을 요청해 주세요.`);
    if (db.product_orders.some((o) => o.buyer_id === user.id && !["delivered", "cancelled"].includes(o.status))) {
      blocks.push("배송이 끝나지 않은 상품 주문이 있습니다.");
    }
    if (db.custom_requests?.some((r) => r.buyerId === user.id && ["pending", "approved", "in_progress"].includes(r.status))) {
      blocks.push("진행 중인 영상 제작 의뢰가 있습니다. 완료하거나 취소해 주세요.");
    }
    return blocks;
  }

  const wallet = db.wallets.find((w) => w.user_id === user.id);
  if (wallet && wallet.available_balance >= minPayout(db.settings)) blocks.push(`출금할 수 있는 수익 ${won(wallet.available_balance)}원이 남아 있습니다. 먼저 출금해 주세요.`);
  if (wallet && wallet.available_balance < 0) blocks.push(`환불로 회수할 금액 ${won(-wallet.available_balance)}원이 남아 있습니다. 문의하기로 알려 주세요.`);
  if (wallet && wallet.pending_balance > 0) blocks.push(`지급 대기 중인 수익 ${won(wallet.pending_balance)}원이 있습니다.`);
  if (db.payout_requests.some((p) => p.user_id === user.id && ["requested", "approved"].includes(p.status))) blocks.push("처리 중인 출금 신청이 있습니다.");
  // 신청만 하고 선발되지 않은 건은 탈퇴할 때 함께 취소한다.
  if ((db.campaign_participations ?? []).some((p) => p.creator_id === user.id && countsAsEntry(p) && p.status !== "applied" && p.status !== "completed")) {
    blocks.push("진행 중인 캠페인이 있습니다. 결과물을 마무리하거나 참여를 취소해 주세요.");
  }
  if (db.custom_video_requests.some((r) => (r.assigned_creator_id === user.id && ["in_progress", "submitted", "revision_requested"].includes(r.status))
    || (r.buyer_id === user.id && ["open", "in_progress", "submitted", "revision_requested"].includes(r.status)))) {
    blocks.push("진행 중인 제작 의뢰가 있습니다.");
  }
  if (db.live_broadcasts?.some((b) => b.creator_id === user.id && b.status === "live")) blocks.push("진행 중인 라이브 방송이 있습니다. 방송을 먼저 종료해 주세요.");
  return blocks;
}

/** 탈퇴하면 사라지는 잔액. 탈퇴 화면에서 미리 알린다. */
export function forfeited(db: Database, user: Profile): string | null {
  const discount = db.buyer_wallets?.find((w) => w.buyer_id === user.id)?.discount_balance ?? 0;
  if (user.role === "buyer" && discount > 0) return `할인 잔액 ${won(discount)}원`;
  const rest = db.wallets.find((w) => w.user_id === user.id)?.available_balance ?? 0;
  return user.role === "creator" && rest > 0 ? `최소 출금액보다 적은 수익 ${won(rest)}원` : null;
}

/** 탈퇴를 처리한다. 정리할 일이 남아 있으면 그 이유를 돌려준다. */
export function withdrawAccount(db: Database, userId: string): string | null {
  const user = db.profiles.find((p) => p.id === userId);
  if (!user) return "회원 정보를 찾을 수 없습니다.";
  const [block] = withdrawalBlocks(db, user);
  if (block) return block;
  for (const p of db.campaign_participations ?? []) {
    if (p.creator_id === user.id && p.status === "applied") Object.assign(p, { status: "cancelled", rejection_reason: "크리에이터가 탈퇴했습니다.", updated_at: now() });
  }
  for (const a of db.custom_video_applications) {
    if (a.creator_id === user.id && a.status === "applied") a.status = "cancelled";
  }
  for (const p of db.payments) {
    if (p.user_id !== user.id || p.status !== "pending") continue;
    p.status = "cancelled";
    p.metadata_json = { ...p.metadata_json, cancel_reason: "회원 탈퇴" };
  }
  for (const o of db.service_orders ?? []) {
    if (o.user_id === user.id && o.status === "awaiting_deposit") Object.assign(o, { status: "cancelled", updated_at: now() });
  }
  user.status = "withdrawn";
  user.updated_at = now();
  audit(db, { actorId: user.id, action: "withdraw_account", targetTable: "profiles", targetId: user.id });
  return null;
}
