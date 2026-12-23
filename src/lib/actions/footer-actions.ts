"use server";

import { revalidatePath } from "next/cache";
import { tx } from "../db";
import { requireAdmin } from "../auth";
import { isWebUrl } from "../input";
import type { ShortsMarketFooterSocialLink } from "../schema";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

export async function updateShortsMarketFooterAction(fd: FormData): Promise<void> {
  const admin = await requireAdmin();

  // 소셜 링크 파싱 (platform_0, url_0, label_0 … 형식)
  const social_links: ShortsMarketFooterSocialLink[] = [];
  let i = 0;
  while (fd.has(`platform_${i}`)) {
    const platform = str(fd, `platform_${i}`);
    const url = str(fd, `url_${i}`);
    const label = str(fd, `label_${i}`);
    if (platform && isWebUrl(url)) {
      social_links.push({ platform, url, label: label || platform });
    }
    i++;
  }

  tx((db) => {
    if (!db.settings.shorts_market_footer) {
      db.settings.shorts_market_footer = {
        company_name: "",
        business_number: "",
        representative: "",
        address: "",
        contact: "",
        email: "",
        copyright: "",
        social_links: [],
      };
    }
    db.settings.shorts_market_footer.company_name = str(fd, "company_name");
    db.settings.shorts_market_footer.business_number = str(fd, "business_number");
    db.settings.shorts_market_footer.representative = str(fd, "representative");
    db.settings.shorts_market_footer.address = str(fd, "address");
    db.settings.shorts_market_footer.contact = str(fd, "contact");
    db.settings.shorts_market_footer.email = str(fd, "email");
    db.settings.shorts_market_footer.copyright = str(fd, "copyright");
    db.settings.shorts_market_footer.social_links = social_links;
    db.settings.updated_by = admin.id;
    db.settings.updated_at = new Date().toISOString();
  });

  revalidatePath("/admin/settings/footer");
  revalidatePath("/");
  revalidatePath("/shorts-market");
}
