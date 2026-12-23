import { BRAND_NAME } from "@/lib/brand";
import { getDb } from "@/lib/db";
import type { Metadata } from "next";
import { requireAdmin } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { ROLE_LABELS, displayName } from "@/lib/schema";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: { default: "관리자", template: `%s · ${BRAND_NAME}` },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdmin();
  return (
    <AppShell theme={getDb().settings.tower?.theme} nav={navForRole("admin")} userName={displayName(user)} roleLabel={ROLE_LABELS.admin}>
      {children}
    </AppShell>
  );
}
