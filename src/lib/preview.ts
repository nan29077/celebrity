import { headers } from "next/headers";

export function isLocalPreviewHost(host: string | null) {
  return host === "localhost:3070" || host === "127.0.0.1:3070" || host === "[::1]:3070";
}

// 임시 터널의 호스트만 공유 링크에 반영한다. 운영 도메인과 메일 주소 설정은 건드리지 않는다.
const tunnelHost = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.trycloudflare\.com(?::443)?$/i;

export async function previewOrigin() {
  if (process.env.NODE_ENV !== "development") return;
  const request = await headers();
  const host = request.get("host");
  const external = isLocalPreviewHost(host) ? request.get("x-forwarded-host") : host;
  if (external && tunnelHost.test(external)) return new URL("https://" + external).origin;
}
