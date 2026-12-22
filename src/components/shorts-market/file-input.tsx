"use client";

import { useState } from "react";
import { MAX_UPLOAD_MB, VIDEO_TYPES, uploadError } from "@/lib/uploads";

/** 고른 영상을 바로 올리고, 저장된 주소를 폼에 담는다. */
export function OriginalFileInput({ onBusy }: { onBusy?: (busy: boolean) => void }) {
  const [url, setUrl] = useState("");
  const [status, setStatus] = useState("");
  const [failed, setFailed] = useState(false);

  async function upload(file: File | undefined) {
    setUrl("");
    setFailed(false);
    if (!file) return setStatus("");
    const error = uploadError(file);
    if (error) { setFailed(true); return setStatus(error); }
    setStatus("올리는 중...");
    onBusy?.(true);
    const body = new FormData();
    body.append("file", file);
    const res = await fetch("/api/creator/requests/upload", { method: "POST", body }).catch(() => null);
    const data = await res?.json().catch(() => null);
    onBusy?.(false);
    if (!res?.ok || !data?.url) { setFailed(true); return setStatus(data?.error ?? "업로드하지 못했습니다. 다시 시도해 주세요."); }
    setUrl(data.url);
    setStatus(`${file.name} 파일을 올렸습니다.`);
  }

  return (
    <div>
      <input type="hidden" name="original_file" value={url} />
      <input type="file" aria-label="원본 영상 파일" accept={Object.keys(VIDEO_TYPES).map((ext) => `.${ext}`).join(",")}
        onChange={(e) => void upload(e.target.files?.[0])}
        className="block w-full text-sm text-gray-600 file:mr-3 file:rounded-xl file:border-0 file:bg-accent-50 file:px-4 file:py-2 file:text-sm file:font-semibold file:text-accent-700" />
      <p role="status" className={`mt-1 text-xs ${failed ? "text-red-700" : "text-gray-500"}`}>{status || `영상 파일 ${MAX_UPLOAD_MB}MB 이하`}</p>
    </div>
  );
}
