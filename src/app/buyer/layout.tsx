import { BRAND_NAME } from "@/lib/brand";
import { alertsFor } from "@/lib/alerts";
import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { displayName } from "@/lib/schema";
import { mailReady } from "@/lib/mail";
import { VerifyNotice } from "@/components/layout/verify-notice";
import { AppShell } from "@/components/layout/app-shell";

export const metadata = { title: { default: "구매자", template: `%s · ${BRAND_NAME}` }, robots: { index: false, follow: false } };

export default async function BuyerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("buyer");
  const db = getDb();
  return (
    <AppShell theme={db.settings.tower?.theme} nav={navForRole("buyer")} alerts={alertsFor(db, user)} userName={displayName(user)} roleLabel="구매자">
      {mailReady() && !user.email_verified_at && <VerifyNotice email={user.email} />}
      {children}
    </AppShell>
  );
}
