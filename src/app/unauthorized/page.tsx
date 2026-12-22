import { redirect } from "next/navigation";
import { LinkButton } from "@/components/ui";
import { IconShield } from "@/components/icons";
import { getCurrentUser } from "@/lib/auth";

export default function UnauthorizedPage() {
  // buyer가 잘못된 경로에 접근하면 라이브마켓으로 리다이렉트
  const currentUser = getCurrentUser();
  if (currentUser?.role === "buyer") {
    redirect("/shorts-market");
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-5 text-center">
      <IconShield size={56} className="text-gray-400 mx-auto" strokeWidth={1.25} />
      <h1 className="mt-4 text-2xl font-extrabold text-white">접근 권한이 없습니다</h1>
      <p className="mt-2 text-sm text-white/70">
        요청하신 페이지에 접근할 수 있는 권한이 없습니다.
      </p>
      <div className="mt-6 flex gap-2">
        <LinkButton href="/" variant="outline">
          홈으로
        </LinkButton>
        <LinkButton href="/login">로그인</LinkButton>
      </div>
    </main>
  );
}
