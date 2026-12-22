import { getDb } from "@/lib/db";
import type { Metadata } from "next";
import { requirePartner } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { displayName } from "@/lib/schema";
import { mailReady } from "@/lib/mail";
import { VerifyNotice } from "@/components/layout/verify-notice";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "크리에이터",
  robots: { index: false, follow: false },
};

export default async function CreatorLayout({ children }: { children: React.ReactNode }) {
  const user = await requirePartner();
  return (
    <AppShell theme={getDb().settings.tower?.theme} nav={navForRole("creator")} userName={displayName(user)} roleLabel="셀러브리티 파트너">
      {mailReady() && !user.email_verified_at && <VerifyNotice email={user.email} />}
      {children}
    </AppShell>
  );
}
