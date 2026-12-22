"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useState, Suspense } from "react";
import { useFormState } from "react-dom";
import { Brand } from "@/components/brand";
import { signupAction } from "@/lib/actions/auth-actions";
import { SubmitButton, FormMessage, FieldError, initialActionState } from "@/components/form";
import s from "../auth.module.css";

const roles = [
  ["creator", "크리에이터", "영상 제작과 판매, 캠페인 참여"],
  ["buyer", "영상 구매자", "숏폼 구매와 맞춤 제작 의뢰"],
  ["advertiser", "광고주", "브랜드 광고와 캠페인 관리"],
];

function SignupForm() {
  const params = useSearchParams();
  const [state, action] = useFormState(signupAction, initialActionState);
  const [role, setRole] = useState(roles.find(([key]) => key === params.get("role")) ?? roles[0]);
  const [agency, setAgency] = useState(params.get("type") === "agency");
  const required = role[0] === "creator" || (role[0] === "advertiser" && agency);
  return (
    <main className={s.backdrop}>
      <div className={s.card}>
        <Link href="/" className={s.logo}><Brand /></Link>
        <h1>회원가입</h1>
        <form action={action} className={s.form}>
          <fieldset>
            <legend>회원 유형</legend>
            <div className={s.tabs}>
              {roles.map(item => <button key={item[0]} type="button" aria-pressed={role[0] === item[0]} onClick={() => setRole(item)}>{item[1]}</button>)}
            </div>
            <p>{role[2]}</p>
            <input type="hidden" name="role" value={role[0]} />
          </fieldset>
          {role[0] === "advertiser" && <label>광고주 유형
            <select name="advertiser_type" value={agency ? "agency" : "execution_company"} onChange={e => setAgency(e.target.value === "agency")}>
              <option value="execution_company">실행사</option><option value="agency">대행사</option>
            </select>
          </label>}
          <label>이름<input name="name" autoComplete="name" placeholder="이름을 입력하세요" required /><FieldError state={state} name="name" /></label>
          <label>이메일<input name="email" type="email" autoComplete="email" placeholder="you@example.com" required /><FieldError state={state} name="email" /></label>
          <label>비밀번호<input name="password" type="password" autoComplete="new-password" minLength={8} placeholder="8자 이상" required /><FieldError state={state} name="password" /></label>
          <label>추천인 코드 {required ? "(필수)" : "(선택)"}
            <input name="referral_code" defaultValue={params.get("ref") ?? ""} placeholder={role[0] === "advertiser" && agency ? "실행사의 추천 코드" : "추천인 코드 입력"} required={required}/>
            <FieldError state={state} name="referral_code" />
          </label>
          <FormMessage state={state}/>
          <SubmitButton className={s.submit}>가입하기</SubmitButton>
        </form>
        <p className={s.link}>이미 계정이 있으신가요? <Link href="/login">로그인</Link></p>
      </div>
    </main>
  );
}

export default function SignupPage() {
  return <Suspense><SignupForm /></Suspense>;
}
