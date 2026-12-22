import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AccountCard } from "@/components/layout/account-card";
import { LinkButton } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { roleHome } from "@/lib/routes";

export default async function UnauthorizedPage() {
  const user = await getCurrentUser();
  if (user?.role === "buyer") redirect("/shorts-market");

  return (
    <AccountCard>
      <div className="text-center">
        <ShieldCheck size={40} className="mx-auto mt-7 text-accent-500" />
        <h1>접근 권한이 필요해요</h1>
        <p className="break-keep text-sm text-gray-600">이 페이지를 이용할 수 있는 계정으로 로그인해 주세요.</p>
        <div className="mt-6 grid grid-cols-2 gap-2">
          <LinkButton variant="outline" href={user ? roleHome(user.role) : "/"}>{user ? "내 공간" : "홈으로"}</LinkButton>
          <LinkButton href="/login">로그인</LinkButton>
        </div>
      </div>
    </AccountCard>
  );
}
