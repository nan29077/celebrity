import { getDb } from "@/lib/db";
import type { Metadata } from "next";
import { requireRole } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { displayName } from "@/lib/schema";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "광고주",
  robots: { index: false, follow: false },
};

export default function AdvertiserLayout({ children }: { children: React.ReactNode }) {
  const user = requireRole("advertiser");
  return (
    <AppShell theme={getDb().settings.tower?.theme} nav={navForRole("advertiser", user.advertiser_type)} userName={displayName(user)} roleLabel={user.advertiser_type === "agency" ? "광고주 · 대행사" : "광고주 · 실행사"}>
      {children}
    </AppShell>
  );
}
