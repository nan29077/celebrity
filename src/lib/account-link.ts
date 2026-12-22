import { createHmac, timingSafeEqual } from "node:crypto";
import { getDb } from "./db";
import { getSecret } from "./session";
import type { Profile } from "./schema";

// 비밀번호 재설정과 이메일 확인에 쓰는 서명 링크. DB에 저장하지 않는다.
// 재설정 링크는 비밀번호 해시를 함께 서명하므로 한 번 쓰면 다시 쓸 수 없다.

type Purpose = "reset" | "verify";
const PATHS: Record<Purpose, string> = { reset: "/reset-password", verify: "/verify-email" };

function signature(purpose: Purpose, user: Profile, expires: number): string {
  const bound = purpose === "reset" ? user.password_hash : `${user.email}.${user.email_verified_at ?? ""}`;
  return createHmac("sha256", getSecret()).update(`${purpose}.${user.id}.${expires}.${bound}`).digest("hex");
}

export function accountLink(purpose: Purpose, user: Profile, minutes: number): string {
  const expires = Date.now() + minutes * 60_000;
  return `${PATHS[purpose]}?token=${user.id}.${expires}.${signature(purpose, user, expires)}`;
}

/** 링크가 유효하면 회원, 아니면 null. db를 넘기면 그 스냅샷의 회원을 돌려준다. */
export function linkedUser(purpose: Purpose, token: unknown, db = getDb()): Profile | null {
  const [id, expiry, sig, rest] = typeof token === "string" ? token.split(".") : [];
  const expires = Number(expiry);
  if (!id || !sig || rest !== undefined || !Number.isSafeInteger(expires) || expires < Date.now()) return null;
  const user = db.profiles.find((p) => p.id === id);
  if (!user || user.role === "advertiser" || user.status === "suspended" || user.status === "withdrawn") return null;
  const actual = Buffer.from(sig, "hex");
  const expected = Buffer.from(signature(purpose, user, expires), "hex");
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? user : null;
}
