import { headers } from "next/headers";

export const accounts = [
  { id: "creator", title: "크리에이터", role: "creator", type: null },
  { id: "buyer", title: "영상 구매자", role: "buyer", type: null },
  { id: "admin", title: "최고관리자", role: "admin", type: null },
] as const;

export async function canUseDemo() {
  if (process.env.NODE_ENV !== "development" || process.env.CELEBRITY_DEMO_LOGIN === "0") return false;
  const request = await headers();
  const host = request.get("host");
  return (host === "localhost:3070" || host === "127.0.0.1:3070" || host === "[::1]:3070")
    && (request.get("x-forwarded-host") ?? host) === host;
}
