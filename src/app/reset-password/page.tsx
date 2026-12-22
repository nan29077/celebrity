import Link from "next/link";
import { AccountCard } from "@/components/layout/account-card";
import { AccountLinkForm } from "@/components/forms/account-link-form";
import { linkedUser } from "@/lib/account-link";
import { resetPasswordAction } from "@/lib/actions/account-link-actions";
import s from "../auth.module.css";

export const metadata = { title: "비밀번호 재설정", robots: { index: false }, referrer: "no-referrer" as const };

export default async function ResetPasswordPage(props: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await props.searchParams;
  const user = linkedUser("reset", token);
  return (
    <AccountCard>
      <h1>비밀번호 재설정</h1>
      {user ? (
        <AccountLinkForm action={resetPasswordAction} label="새 비밀번호 저장">
          <input type="hidden" name="token" value={token} />
          <label>계정<input value={user.email} autoComplete="username" readOnly /></label>
          <label>새 비밀번호<input name="password" type="password" minLength={8} maxLength={100} placeholder="8자 이상" autoComplete="new-password" required /></label>
          <label>새 비밀번호 확인<input name="confirm" type="password" minLength={8} maxLength={100} autoComplete="new-password" required /></label>
        </AccountLinkForm>
      ) : (
        <p className="break-keep text-sm text-gray-600">링크가 만료되었거나 이미 사용되었습니다. <Link href="/forgot-password" className="font-bold text-accent-700">새 링크를 받아 주세요.</Link></p>
      )}
      <p className={s.link}><Link href="/login">로그인으로 돌아가기</Link></p>
    </AccountCard>
  );
}
