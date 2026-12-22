import { NextResponse } from "next/server";
import { getCurrentUser } from "./auth";
import type { CampaignParticipation, Database, Profile, Role } from "./schema";

// ===========================================================================
// Route Handler(API) 전용 인증/권한 가드
// ---------------------------------------------------------------------------
// 서버 액션은 auth.ts 의 requireRole()(redirect 기반)을 쓰지만, API 라우트는
// 리다이렉트가 아니라 401/403 JSON 을 돌려줘야 하므로 별도 헬퍼를 둔다.
//
// 사용 패턴:
//   const auth = await requireApiRole("creator");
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
export async function requireApiRole(...roles: Role[]): Promise<ApiAuthResult> {
  const user = await getCurrentUser();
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

/** 파트너 멤버십을 결제한 크리에이터만 통과 */
export async function requireApiPartner(): Promise<ApiAuthResult> {
  const auth = await requireApiRole("creator");
  if (auth.ok && !auth.user.is_partner) return { ok: false, res: forbidden("파트너 멤버십이 필요합니다.") };
  return auth;
}

/** 로그인만 확인 (역할 무관) */
export async function requireApiUser(): Promise<ApiAuthResult> {
  return await requireApiRole();
}

/** 최고관리자는 모든 참여 건, 크리에이터는 자신의 참여 건만 볼 수 있다. */
export function canAccessParticipation(
  _db: Database,
  user: Profile,
  participation: CampaignParticipation
): boolean {
  if (user.role === "admin") return true;
  if (user.role === "creator") return participation.creator_id === user.id;
  return false;
}
