"use client";

import { useActionState, useState } from "react";
import { FormMessage, SubmitButton, initialActionState } from "@/components/form";
import { setShortsFileAction } from "@/lib/actions/shorts-market-actions";
import { OriginalFileInput } from "./file-input";

/** 이미 등록한 숏폼에 원본 파일을 넣거나 바꾼다. */
export function ShortsFileForm({ id, approved }: { id: string; approved: boolean }) {
  const [state, action] = useActionState(setShortsFileAction, initialActionState);
  const [busy, setBusy] = useState(false);
  return (
    <form action={action} className="mt-3 space-y-2 rounded-xl bg-gray-50 p-3">
      <input type="hidden" name="id" value={id} />
      <OriginalFileInput onBusy={setBusy} />
      {approved && <p className="text-xs text-gray-500">파일을 바꾸면 다시 심사를 받으며, 승인될 때까지 마켓에서 보이지 않습니다.</p>}
      <FormMessage state={state} />
      <fieldset disabled={busy}><SubmitButton size="sm" variant="outline">파일 저장</SubmitButton></fieldset>
    </form>
  );
}
