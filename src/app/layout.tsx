import type { Metadata, Viewport } from "next";
import "./globals.css";

// 폴백 포트는 package.json 의 dev/start 스크립트 포트(3070)와 일치시킨다.
const SITE_URL = process.env.NEXT_PUBLIC_CELEBRITY_URL ?? "http://localhost:3070";
const SITE_NAME = "셀러브리티";
const SITE_TITLE = "셀러브리티 · 콘텐츠가 수익이 되는 곳";
const SITE_DESCRIPTION =
  "AI 영상 제작, 숏폼 마켓, 광고 캠페인, 라이브 커머스를 셀러브리티에서 만나보세요.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  keywords: ["영상 부업", "AI 영상", "숏폼 배포", "영상 판매", "부업", "셀러브리티"],
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png",
    shortcut: "/favicon.ico",
  },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    images: ["/building/spring/wide.webp"],
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "ko_KR",
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ff416c",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <head><link rel="preload" href="/fonts/PretendardVariable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" /></head>
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
