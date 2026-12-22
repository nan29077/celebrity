import Link from "next/link";
import { AccountCard } from "@/components/layout/account-card";
import { AccountLinkForm } from "@/components/forms/account-link-form";
import { verifyEmailAction } from "@/lib/actions/account-link-actions";
import s from "../auth.module.css";

export const metadata = { title: "이메일 확인", robots: { index: false }, referrer: "no-referrer" as const };

// 메일 보안 검사기가 링크를 미리 열어도 확인되지 않도록 버튼을 눌러야 처리한다.
export default async function VerifyEmailPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;
  return (
    <AccountCard>
      <h1>이메일 확인</h1>
      <AccountLinkForm action={verifyEmailAction} label="이메일 확인하기">
        <p className="break-keep text-sm text-gray-600">버튼을 누르면 이메일 확인이 끝납니다.</p>
        <input type="hidden" name="token" value={token ?? ""} />
      </AccountLinkForm>
      <p className={s.link}><Link href="/login">셀러브리티로 이동</Link></p>
    </AccountCard>
  );
}
