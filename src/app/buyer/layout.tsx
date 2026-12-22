import { getDb } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { displayName } from "@/lib/schema";
import { AppShell } from "@/components/layout/app-shell";

export const metadata = { title: "구매자", robots: { index: false, follow: false } };

export default function BuyerLayout({ children }: { children: React.ReactNode }) {
  const user = requireRole("buyer");
  return (
    <AppShell theme={getDb().settings.tower?.theme} nav={navForRole("buyer")} userName={displayName(user)} roleLabel="구매자">
      {children}
    </AppShell>
  );
}
