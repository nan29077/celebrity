import { getCurrentUser } from "@/lib/auth";
import { roleHome } from "@/lib/routes";
import { getDb } from "@/lib/db";
import { marketFooter } from "@/lib/seed";
import { Tower } from "./tower";

export default async function Home() {
  const user = await getCurrentUser();
  const { site_announcement, tower, shorts_market_footer } = getDb().settings;
  const home = user ? (user.role === "creator" && !user.is_partner ? "/partner" : roleHome(user.role)) : null;
  return <Tower home={home} config={tower} announcement={site_announcement} business={marketFooter(shorts_market_footer)} />;
}
