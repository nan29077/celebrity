"use client";

import { useState, useTransition } from "react";
import { resendVerificationAction } from "@/lib/actions/account-link-actions";

/** 메일 서버가 있고 이메일을 확인하지 않은 회원에게만 보인다. */
export function VerifyNotice({ email }: { email: string }) {
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  return (
    <div className="mb-5 grid sm:flex sm:flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-accent-200 bg-accent-50 px-4 py-3 text-sm text-gray-700">
      <span className="min-w-0 flex-1 break-words" role="status">{message || `${email} 주소를 아직 확인하지 않았습니다. 확인 메일의 링크를 열어 주세요.`}</span>
      <button type="button" disabled={pending} className="min-h-11 rounded-full border border-accent-200 bg-white px-4 text-sm font-bold text-accent-700 disabled:opacity-50"
        onClick={() => start(async () => setMessage((await resendVerificationAction()).message ?? ""))}>
        {pending ? "보내는 중..." : "확인 메일 다시 받기"}
      </button>
    </div>
  );
}
