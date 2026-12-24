"use client";

import Link from "next/link";
import { Button } from "@/components/ui";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[60vh] place-items-center px-5 py-16 text-center">
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">화면을 불러오지 못했습니다</h1>
        <p className="mt-2 break-keep text-gray-600">잠시 뒤에 다시 시도해 주세요. 결제나 신청을 하던 중이라면 내역을 먼저 확인해 주세요.</p>
        {error.digest && <p className="mt-2 text-xs text-gray-500">오류 번호 {error.digest}</p>}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <Button type="button" onClick={reset}>다시 시도</Button>
          <Link href="/" className="inline-flex min-h-11 items-center px-3 font-semibold text-accent-700 underline">메인으로</Link>
        </div>
      </div>
    </main>
  );
}
