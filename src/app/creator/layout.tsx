import { getDb } from "@/lib/db";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";
import { navForRole } from "@/lib/nav";
import { displayName } from "@/lib/schema";
import { AppShell } from "@/components/layout/app-shell";

export const metadata: Metadata = {
  title: "크리에이터",
  robots: { index: false, follow: false },
};

export default async function CreatorLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("creator");
  // 셀러브리티 파트너 요금제 미결제 시 소개 페이지로 리다이렉트
  if (!user.is_partner) redirect("/partner");
  return (
    <AppShell theme={getDb().settings.tower?.theme} nav={navForRole("creator")} userName={displayName(user)} roleLabel="셀러브리티 파트너">
      {children}
    </AppShell>
  );
}
