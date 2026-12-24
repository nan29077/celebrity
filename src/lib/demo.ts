import { headers } from "next/headers";
import { isLocalPreviewHost, previewOrigin } from "./preview";

export const accounts = [
  { id: "creator", title: "크리에이터", role: "creator", type: null },
  { id: "buyer", title: "영상 구매자", role: "buyer", type: null },
  { id: "admin", title: "최고관리자", role: "admin", type: null },
] as const;

export async function canUseDemo() {
  if (process.env.NODE_ENV !== "development" || process.env.CELEBRITY_DEMO_LOGIN === "0") return false;
  if (await previewOrigin()) return true;
  const request = await headers();
  const host = request.get("host");
  return isLocalPreviewHost(host)
    && !request.has("cf-connecting-ip") && !request.has("cf-ray")
    && request.get("x-forwarded-proto") !== "https"
    && (request.get("x-forwarded-host") ?? host) === host;
}
