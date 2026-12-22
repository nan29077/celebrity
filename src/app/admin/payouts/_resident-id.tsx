"use client";

import { useState, useTransition } from "react";
import { discardResidentIdAction, revealResidentIdAction } from "@/lib/actions/admin-actions";
import { Button } from "@/components/ui";

/** 원천징수 신고용 주민등록번호. 눌러야 보이고 열람과 폐기는 활동 로그에 남는다. */
export function ResidentId({ payoutId }: { payoutId: string }) {
  const [value, setValue] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();

  return (
    <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-gray-600">
      <span>주민등록번호 {value ?? "●●●●●●-●●●●●●●"}</span>
      {value ? (
        <Button type="button" size="sm" variant="outline" onClick={() => setValue(null)}>숨기기</Button>
      ) : (
        <Button type="button" size="sm" variant="outline" disabled={pending}
          onClick={() => start(async () => setValue(await revealResidentIdAction(payoutId)))}>보기</Button>
      )}
      {asking ? (
        <>
          <Button type="button" size="sm" variant="danger" disabled={pending}
            onClick={() => start(() => discardResidentIdAction(payoutId))}>정말 폐기</Button>
          <Button type="button" size="sm" variant="outline" onClick={() => setAsking(false)}>취소</Button>
        </>
      ) : (
        <Button type="button" size="sm" variant="outline" onClick={() => setAsking(true)}>신고 완료 후 폐기</Button>
      )}
    </div>
  );
}
