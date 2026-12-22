import type { Role } from "./schema";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  group?: string;
}

export function navForRole(role: Role): NavItem[] {
  if (role === "buyer") {
    return [
      { href: "/buyer/mypage", label: "대시보드", icon: "IconUser", group: "내 계정" },
      { href: "/buyer/points", label: "포인트 충전·내역", icon: "IconGem" },
      { href: "/buyer/purchases", label: "영상 구매 내역", icon: "IconFilm", group: "구매" },
      { href: "/buyer/downloads", label: "구매 영상 열기", icon: "IconDownload" },
      { href: "/buyer/orders", label: "상품 주문 내역", icon: "IconPackage" },
      { href: "/buyer/custom-requests", label: "영상 제작 의뢰", icon: "IconClipboard", group: "의뢰" },
      { href: "/buyer/wishlist", label: "찜한 영상", icon: "IconHeart", group: "기타" },
      { href: "/buyer/inquiries", label: "문의하기", icon: "IconMessageSquare" },
      { href: "/buyer/settings", label: "설정", icon: "IconSettings" },
    ];
  }
  switch (role) {
    case "admin":
      return [
        { href: "/admin", label: "대시보드", icon: "IconDashboard", group: "대시보드" },
        { href: "/admin/videos", label: "영상 승인", icon: "IconFilm", group: "콘텐츠 관리" },
        { href: "/admin/requests", label: "영상 의뢰", icon: "IconClipboard" },
        { href: "/admin/campaigns/overview", label: "광고 운영 현황", icon: "IconBarChart", group: "광고 운영" },
        { href: "/admin/campaigns/new", label: "광고 등록", icon: "IconPenLine" },
        { href: "/admin/campaigns", label: "광고 검수·게시", icon: "IconMegaphone" },
        { href: "/admin/campaigns/manage", label: "참여자·결과물 검수", icon: "IconClipboard" },
        { href: "/admin/campaigns/budget", label: "광고 예산", icon: "IconGem" },
        { href: "/admin/shorts-market", label: "숏폼마켓 심사", icon: "IconFilm", group: "숏폼마켓" },
        { href: "/admin/custom-requests", label: "맞춤 의뢰 (숏폼마켓)", icon: "IconClipboard", group: "숏폼마켓" },
        { href: "/admin/products", label: "상품 관리", icon: "IconPackage", group: "쇼핑몰 관리" },
        { href: "/admin/products/orders", label: "쇼츠 판매/발주", icon: "IconReceipt" },
        { href: "/admin/inquiries", label: "구매자 문의", icon: "IconMessageSquare", group: "회원 & 재무" },
        { href: "/admin/members", label: "회원 관리", icon: "IconUsers" },
        { href: "/admin/points", label: "전체 포인트 내역", icon: "IconGem" },
        { href: "/admin/payments", label: "결제 내역", icon: "IconCreditCard" },
        { href: "/admin/service-payments", label: "서비스 이용대금", icon: "IconReceipt" },
        { href: "/admin/payouts", label: "출금 신청", icon: "IconWallet" },
        { href: "/admin/referrals", label: "추천 수당", icon: "IconUsers" },
        { href: "/admin/settings", label: "정책 설정", icon: "IconSettings", group: "운영 & 설정" },
        { href: "/admin/settings/footer", label: "숏폼마켓 푸터", icon: "IconFileText" },
        { href: "/admin/categories", label: "카테고리", icon: "IconTag" },
        { href: "/admin/logs", label: "감사 로그", icon: "IconFileText" },
        { href: "/admin/site", label: "사이트 관리", icon: "IconGlobe" },
        { href: "/admin/studio", label: "셀러 스튜디오 연동", icon: "IconLink" },
        { href: "/admin/ai-story", label: "AI스토리 연동", icon: "IconPenLine" },
      ];
    case "creator":
      return [
        { href: "/creator", label: "대시보드", icon: "IconDashboard", group: "대시보드" },
        { href: "/creator/videos", label: "영상 판매", icon: "IconFilm", group: "콘텐츠" },
        { href: "/creator/shorts-market", label: "내 숏폼", icon: "IconVideo" },
        { href: "/creator/requests", label: "제작 의뢰", icon: "IconClipboard" },
        { href: "/creator/campaigns", label: "캠페인", icon: "IconMegaphone", group: "마케팅" },
        { href: "/creator/shorts-commerce", label: "쇼츠 커머스", icon: "IconShoppingBag" },
        { href: "/creator/live-commerce", label: "라이브커머스", icon: "IconRss" },
        { href: "/creator/wallet", label: "수익 현황", icon: "IconWallet", group: "수익" },
        { href: "/creator/points", label: "포인트 / 출금", icon: "IconGem" },
        { href: "/creator/community", label: "SNS 맞구독", icon: "IconHeartHandshake", group: "커뮤니티" },
        { href: "/creator/social", label: "내 SNS 계정", icon: "IconLink", group: "설정" },
        { href: "/creator/referrals", label: "내 추천 현황", icon: "IconUsers" },
        { href: "/creator/settings", label: "설정", icon: "IconSettings" },
        { href: "/creator/service-payment", label: "서비스 이용대금 결제", icon: "IconCreditCard" },
      ];
    case "advertiser":
      return [];
  }
}
