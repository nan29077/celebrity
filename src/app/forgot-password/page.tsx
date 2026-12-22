import Link from "next/link";
import { AccountCard } from "@/components/layout/account-card";
import { AccountLinkForm } from "@/components/forms/account-link-form";
import { forgotPasswordAction } from "@/lib/actions/account-link-actions";
import { mailReady } from "@/lib/mail";
import s from "../auth.module.css";

export const metadata = { title: "비밀번호 찾기" };
export const dynamic = "force-dynamic";

export default function ForgotPasswordPage() {
  return (
    <AccountCard>
      <h1>비밀번호 찾기</h1>
      {mailReady() ? (
        <>
          <p className="mb-4 break-keep text-sm text-gray-600">가입한 이메일로 비밀번호 재설정 링크를 보내 드립니다.</p>
          <AccountLinkForm action={forgotPasswordAction} label="재설정 링크 받기">
            <label>이메일<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
          </AccountLinkForm>
        </>
      ) : (
        <p className="break-keep text-sm leading-6 text-gray-600">
          메일 발송을 준비하고 있습니다. 관리자에게 가입한 이메일을 알려 주시면 비밀번호 재설정 링크를 보내 드립니다.
        </p>
      )}
      <p className={s.link}><Link href="/login">로그인으로 돌아가기</Link></p>
    </AccountCard>
  );
}
