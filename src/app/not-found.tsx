import { AccountCard } from "@/components/layout/account-card";
import { LinkButton } from "@/components/ui";
import { MapPinOff } from "lucide-react";

export default function NotFound() {
  return (
    <AccountCard>
      <div className="text-center">
        <MapPinOff className="mx-auto mt-7 text-accent-500" size={36} />
        <h1>페이지를 찾을 수 없어요</h1>
        <p className="mb-6 break-keep text-sm text-gray-600">주소를 확인하거나 빌딩에서 원하는 층을 골라 주세요.</p>
        <LinkButton href="/" className="w-full">셀러브리티 홈으로</LinkButton>
      </div>
    </AccountCard>
  );
}
