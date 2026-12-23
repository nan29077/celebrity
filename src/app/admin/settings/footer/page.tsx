import { getDb } from "@/lib/db";
import { requireAdmin } from "@/lib/auth";
import { marketFooter } from "@/lib/seed";
import { FooterSettingsClient } from "./_client";

export default async function AdminFooterSettingsPage() {
  await requireAdmin();
  const db = getDb();
  const footer = marketFooter(db.settings.shorts_market_footer);

  return (
    <div className="space-y-6">
      <FooterSettingsClient initial={footer} />
    </div>
  );
}
