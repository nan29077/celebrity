"use client";

import { useActionState } from "react";
import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { loginAction } from "@/lib/actions/auth-actions";
import { SubmitButton, FormMessage, initialActionState, keepInput } from "@/components/form";
import s from "../auth.module.css";

export function LoginForm() {
  const [state, action] = useActionState(loginAction, initialActionState);
  const [show, setShow] = useState(false);
  return (
    <form action={action} ref={keepInput} className={s.form}>
      <label>이메일<input name="email" type="email" placeholder="you@example.com" autoComplete="email" required /></label>
      <div className={s.password}>
        <label>비밀번호<input name="password" type={show ? "text" : "password"} placeholder="비밀번호 입력" autoComplete="current-password" required /></label>
        <button type="button" aria-label={show ? "비밀번호 숨기기" : "비밀번호 보기"} onClick={() => setShow(!show)}>{show ? <EyeOff size={19}/> : <Eye size={19}/>}</button>
      </div>
      <FormMessage state={state} />
      <SubmitButton className={s.submit}>로그인</SubmitButton>
    </form>
  );
}
