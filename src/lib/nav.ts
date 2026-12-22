import type { Role, AdvertiserType } from "./schema";

export interface NavItem {
  href: string;
  label: string;
  icon: string;
  group?: string;
}

export function navForRole(role: Role, advertiserType?: AdvertiserType | null): NavItem[] {
  if (role === "buyer") {
    return [
      { href: "/buyer/mypage", label: "대시보드", icon: "IconUser", group: "내 계정" },
      { href: "/buyer/points", label: "포인트 내역", icon: "IconGem" },
      { href: "/buyer/purchases", label: "영상 구매 내역", icon: "IconFilm", group: "구매" },
      { href: "/buyer/downloads", label: "다운로드 가능 영상", icon: "IconDownload" },
      { href: "/buyer/custom-requests", label: "영상 제작 의뢰", icon: "IconClipboard", group: "의뢰" },
      { href: "/buyer/wishlist", label: "찜한 영상", icon: "IconHeart", group: "기타" },
      { href: "/buyer/inquiries", label: "문의 내역", icon: "IconMessageSquare" },
    ];
  }
  switch (role) {
    case "admin":
      return [
        { href: "/admin", label: "대시보드", icon: "IconDashboard", group: "대시보드" },
        { href: "/admin/videos", label: "영상 승인", icon: "IconFilm", group: "콘텐츠 관리" },
        { href: "/admin/requests", label: "영상 의뢰", icon: "IconClipboard" },
        { href: "/admin/campaigns", label: "캠페인 승인", icon: "IconMegaphone" },
        { href: "/admin/shorts-market", label: "숏폼마켓 심사", icon: "IconFilm", group: "숏폼마켓" },
        { href: "/admin/custom-requests", label: "맞춤 의뢰 (숏폼마켓)", icon: "IconClipboard", group: "숏폼마켓" },
        { href: "/admin/products", label: "상품 관리", icon: "IconPackage", group: "쇼핑몰 관리" },
        { href: "/admin/products/orders", label: "쇼츠 판매/발주", icon: "IconReceipt" },
        { href: "/admin/members", label: "회원 관리", icon: "IconUsers", group: "회원 & 재무" },
        { href: "/admin/points", label: "포인트", icon: "IconGem" },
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
    case "advertiser": {
      const baseItems: NavItem[] = [
        { href: "/advertiser", label: "대시보드", icon: "IconDashboard", group: "대시보드" },
        { href: "/advertiser/campaigns", label: "캠페인", icon: "IconMegaphone", group: "광고 관리" },
        { href: "/advertiser/points", label: "포인트", icon: "IconGem" },
        { href: "/advertiser/settings", label: "내 계정 정보", icon: "IconUser", group: "설정" },
        { href: "/advertiser/settings/notifications", label: "알림 설정", icon: "IconBell" },
      ];
      if (advertiserType !== "agency") {
        baseItems.push({ href: "/advertiser/agencies", label: "소속 대행사", icon: "IconBuilding" });
      }
      return baseItems;
    }
  }
}
