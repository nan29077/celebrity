import { BRAND_NAME } from "@/lib/brand";
import { alertsFor } from "@/lib/alerts";
import { getDb } from "@/lib/db";
import type { Metadata } from "next";
import { requirePartner } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { displayName } from "@/lib/schema";
import { mailReady } from "@/lib/mail";
import { VerifyNotice } from "@/components/layout/verify-notice";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: { default: "크리에이터", template: `%s · ${BRAND_NAME}` },
  robots: { index: false, follow: false },
};

export default async function CreatorLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePartner();
  const db = getDb();
  return (
    <AppShell theme={db.settings.tower?.theme} nav={navForRole("creator")} alerts={alertsFor(db, user)} userName={displayName(user)} roleLabel="크레비오 파트너">
      {mailReady() && !user.email_verified_at && <VerifyNotice email={user.email} />}
      {children}
    </AppShell>
  );
}
