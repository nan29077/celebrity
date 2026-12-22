import { NextRequest, NextResponse } from "next/server";
import { tx } from "@/lib/db";
import { deliverRequest } from "@/lib/custom-requests";
import { isWebUrl } from "@/lib/participation";
import { requireApiRole } from "@/lib/api-auth";
import { UPLOAD_PATH } from "@/lib/uploads";

const ERRORS = {
  missing: ["의뢰를 찾을 수 없습니다.", 404],
  forbidden: ["이 의뢰에 배정된 크리에이터가 아닙니다.", 403],
  closed: ["지금은 결과물을 제출할 수 없는 상태입니다.", 409],
} as const;

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  // 납품 제출은 크리에이터 본인만. 행위자는 세션에서 읽는다.
  const auth = await requireApiRole("creator");
  if (!auth.ok) return auth.res;
  const { id } = await props.params;
  const { video_url, message } = await req.json().catch(() => ({}));
  if (!isWebUrl(video_url) && !(typeof video_url === "string" && UPLOAD_PATH.test(video_url))) {
    return NextResponse.json({ error: "영상 파일을 올리거나 http 또는 https로 시작하는 링크를 입력해 주세요." }, { status: 400 });
  }

  const result = tx((db) => deliverRequest(db, auth.user, id, video_url, typeof message === "string" ? message.trim() : undefined));
  if (result !== "ok") {
    const [error, status] = ERRORS[result];
    return NextResponse.json({ error }, { status });
  }
  return NextResponse.json({ ok: true });
}
