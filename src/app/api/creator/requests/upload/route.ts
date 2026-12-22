import { NextRequest, NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import { join } from "path";
import { nanoid } from "nanoid";
import { requireApiRole } from "@/lib/api-auth";

export async function POST(req: NextRequest) {
  // 파일 업로드는 로그인한 크리에이터만 (미인증 임의 파일 쓰기 방지)
  const auth = requireApiRole("creator");
  if (!auth.ok) return auth.res;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json({ error: "파일이 없습니다" }, { status: 400 });
    }

    const ext = file.name.split(".").pop() ?? "mp4";
    const filename = `${nanoid()}_${Date.now()}.${ext}`;
    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const uploadDir = join(process.cwd(), "public", "uploads");
    await mkdir(uploadDir, { recursive: true });
    const filePath = join(uploadDir, filename);
    await writeFile(filePath, buffer);

    return NextResponse.json({ url: `/uploads/${filename}`, filename });
  } catch (err) {
    console.error("Upload error:", err);
    return NextResponse.json({ error: "업로드 실패" }, { status: 500 });
  }
}
