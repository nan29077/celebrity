import { NextRequest, NextResponse } from "next/server";
import { requireApiRole } from "@/lib/api-auth";
import { MAX_ATTACHMENT_MB, attachmentError } from "@/lib/uploads";
import { storeUpload } from "@/lib/upload-store";

/** 구매자가 맞춤 의뢰에 붙이는 참고 파일 */
export async function POST(req: NextRequest) {
  const auth = await requireApiRole("buyer");
  if (!auth.ok) return auth.res;
  if (Number(req.headers.get("content-length")) > (MAX_ATTACHMENT_MB + 1) * 1024 * 1024) {
    return NextResponse.json({ error: `${MAX_ATTACHMENT_MB}MB 이하 파일만 첨부할 수 있습니다.` }, { status: 413 });
  }
  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "파일이 없습니다." }, { status: 400 });
    const error = attachmentError(file);
    if (error) return NextResponse.json({ error }, { status: 400 });
    const saved = await storeUpload(auth.user, file);
    return NextResponse.json(saved, { status: "error" in saved ? 413 : 200 });
  } catch (err) {
    console.error("Attachment error:", err);
    return NextResponse.json({ error: "업로드하지 못했습니다. 다시 시도해 주세요." }, { status: 500 });
  }
}
