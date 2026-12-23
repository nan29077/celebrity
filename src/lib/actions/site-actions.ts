"use server";

import { themes, floors } from "@/app/tower-data";
import { revalidatePath } from "next/cache";
import { tx } from "../db";
import { requireAdmin } from "../auth";
import { isLink } from "../input";
import type { SiteBanner, SiteHowtoBlock, SiteRevenueStat } from "../schema";

const now = () => new Date().toISOString();
let _id = 0;
const uid = () => `banner-${Date.now()}-${++_id}`;

// === 공지사항 업데이트 ====================================================
export async function updateAnnouncementAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const text = String(fd.get("announcement") ?? "").trim().slice(0, 300);
  tx((db) => {
    db.settings.site_announcement = text || null;
    db.settings.updated_at = now();
  });
  revalidatePath("/");
  revalidatePath("/admin/site");
  revalidatePath("/guide");
}

// === 배너 추가 =============================================================
export async function addBannerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const banner: SiteBanner = {
    id: uid(),
    title:     String(fd.get("title") ?? ""),
    subtitle:  String(fd.get("subtitle") ?? ""),
    cta_label: String(fd.get("cta_label") ?? ""),
    cta_href:  String(fd.get("cta_href") ?? ""),
    gradient:  String(fd.get("gradient") ?? "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)"),
    is_active: fd.get("is_active") === "on",
  };
  if (!banner.title || (banner.cta_href && !isLink(banner.cta_href))) return;
  tx((db) => {
    db.settings.site_banners = [...(db.settings.site_banners ?? []), banner];
    db.settings.updated_at = now();
  });
  revalidatePath("/admin/site");
  revalidatePath("/");
  revalidatePath("/guide");
}

// === 배너 활성/비활성 토글 =================================================
export async function toggleBannerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  tx((db) => {
    const b = db.settings.site_banners?.find((x) => x.id === id);
    if (b) b.is_active = !b.is_active;
    db.settings.updated_at = now();
  });
  revalidatePath("/admin/site");
  revalidatePath("/");
  revalidatePath("/guide");
}

// === 배너 삭제 =============================================================
export async function deleteBannerAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = String(fd.get("id") ?? "");
  tx((db) => {
    db.settings.site_banners = (db.settings.site_banners ?? []).filter((b) => b.id !== id);
    db.settings.updated_at = now();
  });
  revalidatePath("/admin/site");
  revalidatePath("/");
  revalidatePath("/guide");
}

// === 이용 방법 블록 업데이트 ===============================================
export async function updateHowtoBlockAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const blocks: SiteHowtoBlock[] = [];
  let i = 0;
  while (fd.get(`blocks[${i}][title]`) !== null) {
    blocks.push({
      step:        Number(fd.get(`blocks[${i}][step]`) ?? i + 1),
      role:        String(fd.get(`blocks[${i}][role]`) ?? "all") as SiteHowtoBlock["role"],
      title:       String(fd.get(`blocks[${i}][title]`) ?? ""),
      description: String(fd.get(`blocks[${i}][description]`) ?? ""),
    });
    i++;
  }
  tx((db) => {
    db.settings.site_howto_blocks = blocks;
    db.settings.updated_at = now();
  });
  revalidatePath("/admin/site");
  revalidatePath("/");
  revalidatePath("/guide");
}

// === 수익 현황 통계 업데이트 ===============================================
export async function updateRevenueStatsAction(fd: FormData): Promise<void> {
  await requireAdmin();
  const stats: SiteRevenueStat[] = [];
  let i = 0;
  while (fd.get(`stats[${i}][key]`) !== null) {
    stats.push({
      key:    String(fd.get(`stats[${i}][key]`) ?? ""),
      label:  String(fd.get(`stats[${i}][label]`) ?? ""),
      value:  String(fd.get(`stats[${i}][value]`) ?? ""),
      suffix: String(fd.get(`stats[${i}][suffix]`) ?? ""),
    });
    i++;
  }
  tx((db) => {
    db.settings.site_stats_public = fd.get("site_stats_public") === "on";
    db.settings.site_revenue_stats = stats.filter((s) => s.key && s.label);
    db.settings.updated_at = now();
  });
  revalidatePath("/admin/site");
  revalidatePath("/");
  revalidatePath("/guide");
}

export async function updateTowerAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();
  const theme = themes.find(t => t.id === fd.get("theme"));
  if (!theme) throw new Error("빌딩 테마를 선택해 주세요.");
  const introductions: Record<string, { title: string; text: string }> = {};
  for (const floor of floors) {
    const title = String(fd.get(floor.image + "-title") ?? "").trim().slice(0, 48) || floor.title;
    const text = String(fd.get(floor.image + "-text") ?? "").trim().slice(0, 240) || floor.text;
    if (title !== floor.title || text !== floor.text) introductions[floor.image] = { title, text };
  }
  tx(db => {
    db.settings.tower = { theme: theme.id, introductions };
    db.settings.updated_by = admin.id;
    db.settings.updated_at = now();
  });
  revalidatePath("/", "layout");
}
