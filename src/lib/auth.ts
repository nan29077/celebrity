import { redirect } from "next/navigation";
import { getDb } from "./db";
import { readSession } from "./session";
import type { Profile, Role } from "./schema";

// ===========================================================================
// 인증/권한 헬퍼 (서버 전용)
// ===========================================================================

/** 현재 로그인 사용자 (없으면 null) */
export async function getCurrentUser(): Promise<Profile | null> {
  const session = await readSession();
  if (!session) return null;
  const user = getDb().profiles.find((p) => p.id === session.userId);
  if (!user || !session.matches(user)) return null;
  return user.role !== "advertiser" && user.status !== "withdrawn" && user.status !== "suspended" ? user : null;
}

/** 로그인 필수. 미로그인 시 /login 으로 리다이렉트 */
export async function requireUser(): Promise<Profile> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

/** 특정 역할 필수. 권한 없으면 /unauthorized */
export async function requireRole(...roles: Role[]): Promise<Profile> {
  const user = await requireUser();
  if (!roles.includes(user.role)) redirect("/unauthorized");
  // 활성 상태가 아니면(가입비 결제 대기 등) 결제 안내 페이지로
  if (user.status === "pending") redirect("/payment/activate");
  if (user.status === "suspended") redirect("/unauthorized");
  return user;
}

/** 파트너 멤버십을 결제한 크리에이터 전용. 레이아웃은 화면 이동 때 다시 실행되지 않으므로 화면과 액션마다 확인한다. */
export async function requirePartner(): Promise<Profile> {
  const user = await requireRole("creator");
  if (!user.is_partner) redirect("/partner");
  return user;
}

/** 관리자 전용. 레이아웃과 별개로 화면마다 호출해야 한다. */
export async function requireAdmin(): Promise<Profile> {
  return await requireRole("admin");
}

/** 구매자 전용 */
export async function requireBuyer(): Promise<Profile> {
  return await requireRole("buyer");
}
