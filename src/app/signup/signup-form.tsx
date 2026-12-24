"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signupAction } from "@/lib/actions/auth-actions";
import { SubmitButton, FormMessage, FieldError, initialActionState, keepInput } from "@/components/form";
import s from "../auth.module.css";

const roles = [
  ["creator", "크리에이터", "영상 제작과 판매, 캠페인 참여"],
  ["buyer", "영상 구매자", "숏폼 구매와 맞춤 제작 의뢰"],
];

export function SignupForm({ role: initialRole, referral, codeRequired }: { role?: string; referral?: string; codeRequired: boolean }) {
  const [state, action] = useActionState(signupAction, initialActionState);
  const [role, setRole] = useState(roles.find(([key]) => key === initialRole) ?? roles[0]);
  const required = codeRequired && role[0] === "creator";
  return (
    <>
      <h1>회원가입</h1>
      <form action={action} ref={keepInput} className={s.form}>
        <fieldset>
          <legend>회원 유형</legend>
          <div className={s.tabs}>
            {roles.map(item => <button key={item[0]} type="button" aria-pressed={role[0] === item[0]} onClick={() => setRole(item)}>{item[1]}</button>)}
          </div>
          <p>{role[2]}</p>
          <input type="hidden" name="role" value={role[0]} />
        </fieldset>
        <label>이름<input name="name" autoComplete="name" placeholder="이름을 입력하세요" required /><FieldError state={state} name="name" /></label>
        <label>이메일<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /><FieldError state={state} name="email" /></label>
        <label>비밀번호<input name="password" type="password" autoComplete="new-password" minLength={8} placeholder="8자 이상" required /><FieldError state={state} name="password" /></label>
        <label>추천인 코드 {required ? "(필수)" : "(선택)"}
          <input name="referral_code" defaultValue={referral ?? ""} placeholder="추천인 코드 입력" required={required}/>
          <FieldError state={state} name="referral_code" />
        </label>
        <div className={s.agree}>
          <input type="checkbox" id="signup-agree" name="agree" required />
          <label htmlFor="signup-agree">
            <Link href="/terms" target="_blank">서비스 이용약관</Link>과 <Link href="/terms#article-21" target="_blank">개인정보 처리</Link>에 동의합니다. (필수)
          </label>
        </div>
        <FormMessage state={state}/>
        <SubmitButton className={s.submit}>가입하기</SubmitButton>
      </form>
      <p className={s.link}>이미 계정이 있으신가요? <Link href="/login">로그인</Link></p>
    </>
  );
}
