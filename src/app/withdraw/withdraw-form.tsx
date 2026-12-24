"use client";

import { AccountLinkForm } from "@/components/forms/account-link-form";
import { withdrawAction } from "@/lib/actions/auth-actions";
import s from "../auth.module.css";

export function WithdrawForm() {
  return (
    <AccountLinkForm action={withdrawAction} label="탈퇴하기">
      <label>비밀번호 확인<input name="password" type="password" autoComplete="current-password" placeholder="지금 쓰는 비밀번호" required /></label>
      <div className={s.agree}>
        <input type="checkbox" id="withdraw-agree" name="agree" required />
        <label htmlFor="withdraw-agree">위 내용을 모두 확인했고 탈퇴에 동의합니다.</label>
      </div>
    </AccountLinkForm>
  );
}
