import { headers } from "next/headers";

export const accounts = [
  { id: "creator", title: "크리에이터", role: "creator", type: null },
  { id: "buyer", title: "영상 구매자", role: "buyer", type: null },
  { id: "advertiser", title: "광고주 · 실행사", role: "advertiser", type: "execution_company" },
  { id: "agency", title: "광고주 · 대행사", role: "advertiser", type: "agency" },
  { id: "admin", title: "관리자", role: "admin", type: null },
] as const;

export function canUseDemo() {
  if (process.env.NODE_ENV !== "development" || process.env.CELEBRITY_DEMO_LOGIN === "0") return false;
  const request = headers();
  const host = request.get("host");
  return (host === "localhost:3070" || host === "127.0.0.1:3070" || host === "[::1]:3070")
    && (request.get("x-forwarded-host") ?? host) === host;
}
