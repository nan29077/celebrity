import type { AppSettings, SiteBanner } from "./schema";

export const BRAND_GRADIENT = "linear-gradient(135deg, #d8453b 0%, #c81d55 100%)";

/** 기존 DB에 남은 초기 홍보 배너만 빼고 관리자가 등록한 배너는 유지한다. */
export function siteBanners(settings: AppSettings): SiteBanner[] {
  return (settings.site_banners ?? []).filter((b) => b.id !== "banner-1");
}
