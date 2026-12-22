"use client";

import { useActionState } from "react";
import { FormMessage, SubmitButton, initialActionState, keepInput, type ActionState } from "@/components/form";
import s from "@/app/auth.module.css";

/** 비밀번호 찾기, 재설정, 이메일 확인 화면이 함께 쓰는 폼. 성공하면 결과만 보여 준다. */
export function AccountLinkForm({ action, label, children }: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  label: string;
  children: React.ReactNode;
}) {
  const [state, submit] = useActionState(action, initialActionState);
  if (state.ok) return <FormMessage state={state} />;
  return (
    <form action={submit} ref={keepInput} className={s.form}>
      {children}
      <FormMessage state={state} />
      <SubmitButton className={s.submit}>{label}</SubmitButton>
    </form>
  );
}
