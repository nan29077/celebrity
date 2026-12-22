import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import type { AdCampaign, CampaignParticipation, Database, Profile, Role } from "./schema";

// ===========================================================================
// Route Handler(API) 전용 인증/권한 가드
// ---------------------------------------------------------------------------
// 서버 액션은 auth.ts 의 requireRole()(redirect 기반)을 쓰지만, API 라우트는
// 리다이렉트가 아니라 401/403 JSON 을 돌려줘야 하므로 별도 헬퍼를 둔다.
//
// 사용 패턴:
//   const auth = requireApiRole("creator");
//   if (!auth.ok) return auth.res;
//   const user = auth.user;   // 세션에서 확인된 사용자
//
// 원칙: 행위자(actor) 식별은 절대 request body 를 신뢰하지 않고 세션에서만 읽는다.
// ===========================================================================

export type ApiAuthResult =
  | { ok: true; user: Profile }
  | { ok: false; res: NextResponse };

export function unauthorized(message = "로그인이 필요합니다."): NextResponse {
  return NextResponse.json({ error: message }, { status: 401 });
}

export function forbidden(message = "권한이 없습니다."): NextResponse {
  return NextResponse.json({ error: message }, { status: 403 });
}

/** 로그인 필수. roles 를 넘기면 해당 역할만 통과 */
export function requireApiRole(...roles: Role[]): ApiAuthResult {
  const user = getCurrentUser();
  if (!user) return { ok: false, res: unauthorized() };
  if (user.status === "suspended" || user.status === "withdrawn") {
    return { ok: false, res: forbidden("이용이 정지된 계정입니다.") };
  }
  if (user.status === "pending") {
    return { ok: false, res: forbidden("가입 절차가 완료되지 않은 계정입니다.") };
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    return { ok: false, res: forbidden() };
  }
  return { ok: true, user };
}

/** 로그인만 확인 (역할 무관) */
export function requireApiUser(): ApiAuthResult {
  return requireApiRole();
}

/** 관리자 또는 해당 캠페인을 소유한 광고주인가 */
export function canManageCampaign(user: Profile, campaign: AdCampaign): boolean {
  if (user.role === "admin") return true;
  if (user.role === "advertiser") return campaign.advertiser_id === user.id;
  return false;
}

/**
 * 이 참여 건을 열람/조작할 수 있는가.
 * - admin: 전부
 * - advertiser: 자기 캠페인의 참여 건만
 * - creator: 자기 참여 건만
 */
export function canAccessParticipation(
  db: Database,
  user: Profile,
  participation: CampaignParticipation
): boolean {
  if (user.role === "admin") return true;
  if (user.role === "creator") return participation.creator_id === user.id;
  if (user.role === "advertiser") {
    const campaign = db.ad_campaigns.find((c) => c.id === participation.campaign_id);
    return !!campaign && campaign.advertiser_id === user.id;
  }
  return false;
}

/** 관리자 또는 캠페인 소유 광고주만 통과시키는 조합 가드 */
export function ensureCampaignManager(
  user: Profile,
  campaign: AdCampaign | undefined
): NextResponse | null {
  if (!campaign) return NextResponse.json({ error: "캠페인을 찾을 수 없습니다." }, { status: 404 });
  if (!canManageCampaign(user, campaign)) return forbidden();
  return null;
}
