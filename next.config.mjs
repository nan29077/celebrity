const development = process.env.NODE_ENV === "development";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // 이전 미리보기에서 1년 캐시된 page.js 등과 다른 주소로 개발 파일을 요청한다.
  ...(development && { deploymentId: "crevio-preview" }),
  // 개발 중에도 모바일 하단 탭과 테마 선택 버튼을 가리지 않는다.
  devIndicators: false,
  allowedDevOrigins: ["localhost", "127.0.0.1", "[::1]", "*.trycloudflare.com"],
  // 카카오톡처럼 HTML의 head만 읽는 공유 수집기에도 메타데이터를 먼저 보낸다.
  htmlLimitedBots: /.*/,
  distDir: process.env.NODE_ENV === "production" ? ".next-build" : ".next",
  poweredByHeader: false,

  compiler: {
    removeConsole: process.env.NODE_ENV === "production" ? { exclude: ["error", "warn"] } : false,
  },

  // next/image를 쓰지 않으므로 외부 이미지를 대신 받아 오는 최적화 서버를 끈다.
  images: { unoptimized: true },

  experimental: {
    cpus: 3,
    // Windows 미리보기에서 상품 상세와 조회 API마다 별도 콘솔이 뜨지 않게 한다.
    workerThreads: process.platform === "win32" && development,
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          {
            key: "Content-Security-Policy",
            value: "base-uri 'self'; object-src 'none'; form-action 'self'; frame-ancestors 'none'; frame-src https://www.youtube.com https://www.youtube-nocookie.com",
          },
          ...(process.env.NEXT_PUBLIC_CELEBRITY_URL?.startsWith("https://")
            ? [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]
            : []),
        ],
      },
      {
        // 토스페이먼츠 결제창과 카드사 화면을 열어야 하므로 결제 화면에서만 프레임과 폼 제한을 푼다.
        source: "/payment/:path*",
        headers: [
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
          { key: "Content-Security-Policy", value: "base-uri 'self'; object-src 'none'; frame-ancestors 'none'" },
        ],
      },
      {
        source: "/crevio-service-brochure.pdf",
        headers: [{
          key: "Content-Disposition",
          value: `attachment; filename="crevio-service-brochure.pdf"; filename*=UTF-8''${encodeURIComponent("크레비오-서비스-소개서.pdf")}`,
        }],
      },
      {
        source: "/_next/static/(.*)",
        headers: [{ key: "Cache-Control", value: development ? "no-store" : "public, max-age=31536000, immutable" }],
      },
    ];
  },
};

export default nextConfig;
