import { redirect } from "next/navigation";
import { requireRole } from "@/lib/auth";

export default function BuyerLayout({ children }: { children: React.ReactNode }) {
  // buyer 역할 필수 (미로그인/다른 역할 → /login 또는 /unauthorized)
  requireRole("buyer");
  return <>{children}</>;
}
