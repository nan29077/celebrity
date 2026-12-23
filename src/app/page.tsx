import { getCurrentUser } from "@/lib/auth";
import { roleHome } from "@/lib/routes";
import { getDb } from "@/lib/db";
import { marketFooter } from "@/lib/seed";
import { SiteBanners } from "@/components/site-banners";
import { Tower } from "./tower";

export default async function Home() {
  const user = await getCurrentUser();
  const { settings } = getDb();
  const { site_announcement, tower, shorts_market_footer } = settings;
  const home = user ? (user.role === "creator" && !user.is_partner ? "/partner" : roleHome(user.role)) : null;
  return <Tower home={home} config={tower} announcement={site_announcement} business={marketFooter(shorts_market_footer)}>
    <SiteBanners settings={settings} />
  </Tower>;
}
