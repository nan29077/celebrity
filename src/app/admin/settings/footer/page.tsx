import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { defaultShortsMarketFooter } from "@/lib/seed";
import { FooterSettingsClient } from "./_client";

export default async function AdminFooterSettingsPage() {
  await requireAdmin();
  const db = getDb();
  const footer = db.settings?.shorts_market_footer ?? defaultShortsMarketFooter();

  return (
    <div className="space-y-6">
      <FooterSettingsClient initial={footer} />
    </div>
  );
}
