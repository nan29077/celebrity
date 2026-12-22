import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";

import { localSecret } from "./db";
import type { Profile } from "./schema";

const COOKIE_NAME = process.env.NODE_ENV === "production" ? "celebrity_session" : "celebrity_preview_3070";

export function getSecret(): string {
  return process.env.CELEBRITY_SESSION_SECRET?.trim() || localSecret("session");
}

const MAX_AGE = 60 * 60 * 24 * 7;

// 만료 시각과 비밀번호 해시를 함께 서명한다. 비밀번호를 바꾸면 이전에 발급한 로그인은 모두 끊긴다.
function signature(user: Pick<Profile, "id" | "password_hash">, expires: number): string {
  return createHmac("sha256", getSecret()).update(`${user.id}.${expires}.${user.password_hash}`).digest("hex");
}

export async function setSession(user: Pick<Profile, "id" | "password_hash">): Promise<void> {
  const expires = Date.now() + MAX_AGE * 1000;
  (await cookies()).set(COOKIE_NAME, `${user.id}.${expires}.${signature(user, expires)}`, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    // 운영 주소가 HTTPS면 암호화된 연결에서만 쿠키를 보낸다.
    secure: (process.env.NEXT_PUBLIC_CELEBRITY_URL ?? "").startsWith("https://"),
    maxAge: MAX_AGE,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

/** 쿠키의 회원 ID를 꺼낸다. 서명은 회원 정보가 있어야 확인할 수 있으므로 matches로 반드시 검사한다. */
export async function readSession() {
  const [userId, expiry, sig, rest] = (await cookies()).get(COOKIE_NAME)?.value.split(".") ?? [];
  const expires = Number(expiry);
  if (!userId || !sig || rest !== undefined || !Number.isSafeInteger(expires) || expires < Date.now()) return null;
  return {
    userId,
    matches(user: Pick<Profile, "id" | "password_hash">) {
      const actual = Buffer.from(sig, "hex");
      const expected = Buffer.from(signature(user, expires), "hex");
      return user.id === userId && actual.length === expected.length && timingSafeEqual(actual, expected);
    },
  };
}
