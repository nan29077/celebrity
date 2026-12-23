import { BRAND_NAME } from "./brand";
import type { AppSettings, SiteBanner } from "./schema";

export const BRAND_GRADIENT = "linear-gradient(135deg, #d8453b 0%, #c81d55 100%)";

/** 이름을 바꾸기 전에 저장된 기본 배너의 옛 서비스명을 새 이름으로 보여 준다. */
export function bannerTitle(b: SiteBanner): string {
  return b.id === "banner-1" ? b.title.replace("셀러브리티", BRAND_NAME) : b.title;
}

export function siteBanners(settings: AppSettings): SiteBanner[] {
  return (settings.site_banners ?? []).filter((b) => b.is_active).map((b) => ({ ...b, title: bannerTitle(b) }));
}
