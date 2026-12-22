import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { nanoid } from "nanoid";
import { requireApiRole } from "@/lib/api-auth";
import { MAX_UPLOAD_MB, uploadError } from "@/lib/uploads";

export async function POST(req: NextRequest) {
  // 파일 업로드는 로그인한 크리에이터만 (미인증 임의 파일 쓰기 방지)
  const auth = await requireApiRole("creator");
  if (!auth.ok) return auth.res;
  // 본문을 읽기 전에 너무 큰 요청을 거른다. 폼 데이터 여유분 1MB를 더한다.
  if (Number(req.headers.get("content-length")) > (MAX_UPLOAD_MB + 1) * 1024 * 1024) {
    return NextResponse.json({ error: `${MAX_UPLOAD_MB}MB 이하 파일만 올릴 수 있습니다.` }, { status: 413 });
  }

  try {
    const file = (await req.formData()).get("file");
    if (!(file instanceof File)) return NextResponse.json({ error: "파일이 없습니다." }, { status: 400 });
    const error = uploadError(file);
    if (error) return NextResponse.json({ error }, { status: 400 });

    const filename = `${nanoid()}.${file.name.split(".").pop()!.toLowerCase()}`;
    const directory = join(process.cwd(), "data", "celebrity", "uploads");
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, filename), Buffer.from(await file.arrayBuffer()));
    return NextResponse.json({ url: `/uploads/${filename}`, filename });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "업로드하지 못했습니다. 다시 시도해 주세요." }, { status: 500 });
  }
}
