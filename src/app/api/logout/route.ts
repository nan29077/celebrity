import { clearSession } from "@/lib/session";

// 배포 전에 열린 탭에서도 빌드별 서버 액션 ID 없이 로그아웃할 수 있게 한다.
export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const site = request.headers.get("sec-fetch-site");
  const host = request.headers.get("host");
  const protocol = request.headers.get("x-forwarded-proto") ?? new URL(request.url).protocol.slice(0, -1);
  const sameOrigin = origin ? origin === `${protocol}://${host}` : site === "same-origin";
  if (!sameOrigin || (site && site !== "same-origin")) {
    return new Response(null, { status: 403 });
  }

  await clearSession();
  return new Response(null, {
    status: 303,
    headers: { Location: "/login", "Cache-Control": "no-store" },
  });
}
