"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { createResetLinkAction } from "@/lib/actions/account-link-actions";

/** 메일을 받을 수 없는 회원에게 전달할 비밀번호 재설정 링크를 만든다. */
export function ResetLink({ userId }: { userId: string }) {
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  const create = () => start(async () => {
    const result = await createResetLinkAction(userId);
    if ("error" in result) return setMessage(result.error);
    const url = location.origin + result.path;
    setLink(url);
    const copied = await navigator.clipboard?.writeText(url).then(() => true, () => false);
    setMessage(`${copied ? "링크를 복사했습니다. " : ""}본인에게만 전달하세요. 24시간 동안 한 번만 쓸 수 있습니다.`);
  });

  return (
    <div className="mt-4 border-t border-gray-100 pt-4">
      <Button type="button" size="sm" variant="outline" onClick={create} disabled={pending}>비밀번호 재설정 링크 만들기</Button>
      {link && <input readOnly value={link} aria-label="비밀번호 재설정 링크" onFocus={(e) => e.target.select()}
        className="mt-2 block w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-xs text-gray-700" />}
      {message && <p role="status" className="mt-2 text-xs text-gray-600">{message}</p>}
    </div>
  );
}
