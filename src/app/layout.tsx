import type { Metadata, Viewport } from "next";
import { BRAND_EN, BRAND_NAME, BRAND_SLOGAN } from "@/lib/brand";
import { previewOrigin } from "@/lib/preview";
import { beforeGateway, fullReview, pgReview } from "@/lib/payment/provider";
import { PaymentReview } from "@/components/payment-review";
import "./globals.css";

// 폴백 포트는 package.json 의 dev/start 스크립트 포트(3070)와 일치시킨다.
const SITE_URL = process.env.NEXT_PUBLIC_CELEBRITY_URL || "http://localhost:3070";
const SITE_TITLE = `${BRAND_NAME} · ${BRAND_SLOGAN}`;
const SITE_DESCRIPTION =
  `AI 영상 제작부터 숏폼 판매, 캠페인과 라이브 커머스까지. ${BRAND_NAME}에서 시작하세요.`;
const SHARE_IMAGE = {
  url: "/crevio-share.jpg",
  width: 1200,
  height: 630,
  type: "image/jpeg",
  alt: SITE_TITLE,
};

const siteMetadata: Metadata = {
  title: {
    default: SITE_TITLE,
    template: `%s · ${BRAND_NAME}`,
  },
  description: SITE_DESCRIPTION,
  applicationName: BRAND_NAME,
  keywords: ["영상 부업", "AI 영상", "숏폼 배포", "영상 판매", "부업", BRAND_NAME, BRAND_EN],
  appleWebApp: { title: BRAND_NAME },
  formatDetection: { telephone: false },
  icons: {
    icon: [
      { url: "/favicon.svg?crevio", type: "image/svg+xml" },
      { url: "/favicon.ico?crevio", sizes: "any" },
      { url: "/crevio-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/apple-touch-icon.png?crevio",
    shortcut: "/favicon.ico?crevio",
  },
  alternates: { canonical: "./" },
  openGraph: {
    type: "website",
    siteName: BRAND_NAME,
    images: [SHARE_IMAGE],
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    locale: "ko_KR",
    url: "./",
  },
  twitter: {
    card: "summary_large_image",
    images: [SHARE_IMAGE],
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
  },
  robots: {
    index: false,
    follow: false,
  },
};

export async function generateMetadata(): Promise<Metadata> {
  return { ...siteMetadata, metadataBase: new URL((await previewOrigin()) ?? SITE_URL) };
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ff416c",
};

// 자동 완성이나 보안 확장 프로그램이 버튼과 입력칸에 속성을 붙이면 미리보기에 "1 Issue"가 뜬다.
// 화면이 준비되는 동안 그 속성만 지운다. 앱에서 생긴 오류는 그대로 표시된다.
const IGNORE_EXTENSIONS = `(() => {
  const added = /^(fdprocessedid|bis_|cz-|__processed|data-(gr|lt|np|lastpass|dashlane|1p|bwignore|darkreader|sharkid|kwimpala|temp-mail)-?)/;
  const clean = (el) => { for (const name of el.getAttributeNames()) if (added.test(name)) el.removeAttribute(name); };
  const watch = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "attributes") { if (added.test(m.attributeName)) clean(m.target); }
      else for (const node of m.addedNodes) if (node.nodeType === 1) { clean(node); node.querySelectorAll("*").forEach(clean); }
    }
  });
  watch.observe(document.documentElement, { subtree: true, childList: true, attributes: true });
  addEventListener("load", () => setTimeout(() => watch.disconnect(), 5000));
})()`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    // 브라우저 확장 프로그램이 html과 body에 붙이는 속성은 화면 오류로 보지 않는다.
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link rel="preload" href="/fonts/PretendardVariable.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        {process.env.NODE_ENV === "development" && <script dangerouslySetInnerHTML={{ __html: IGNORE_EXTENSIONS }} />}
      </head>
      <body className="min-h-screen antialiased" suppressHydrationWarning>
        <PaymentReview active={pgReview()} beforeGateway={beforeGateway()} full={fullReview()}>{children}</PaymentReview>
      </body>
    </html>
  );
}
