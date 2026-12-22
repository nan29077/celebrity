import { cookies } from "next/headers";
import { createHmac, timingSafeEqual } from "crypto";

import { localSecret } from "./db";

const COOKIE_NAME = process.env.NODE_ENV === "production" ? "celebrity_session" : "celebrity_preview_3070";

function getSecret(): string {
  return process.env.CELEBRITY_SESSION_SECRET?.trim() || localSecret("session");
}

function sign(userId: string): string {
  const sig = createHmac("sha256", getSecret()).update(userId).digest("hex");
  return `${userId}.${sig}`;
}

function verify(token: string | undefined): string | null {
  if (!token) return null;
  const idx = token.lastIndexOf(".");
  if (idx < 0) return null;
  const userId = token.slice(0, idx);
  const sig = token.slice(idx + 1);
  const expected = createHmac("sha256", getSecret()).update(userId).digest("hex");
  try {
    const a = Buffer.from(sig, "hex");
    const b = Buffer.from(expected, "hex");
    if (a.length !== b.length) return null;
    return timingSafeEqual(a, b) ? userId : null;
  } catch {
    return null;
  }
}

export async function setSession(userId: string): Promise<void> {
  (await cookies()).set(COOKIE_NAME, sign(userId), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    // 운영 주소가 HTTPS면 암호화된 연결에서만 쿠키를 보낸다.
    secure: (process.env.NEXT_PUBLIC_CELEBRITY_URL ?? "").startsWith("https://"),
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSession(): Promise<void> {
  (await cookies()).delete(COOKIE_NAME);
}

export async function getSessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  return verify(token);
}
