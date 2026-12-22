import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { requireApiRole, forbidden } from "@/lib/api-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  // 납품 제출은 크리에이터 본인만. 행위자는 세션에서 읽는다.
  const auth = requireApiRole("creator");
  if (!auth.ok) return auth.res;
  const creator_id = auth.user.id;

  const db = getDb();
  const { id } = params;
  const body = await req.json();
  const { video_url, message } = body;

  const request = db.custom_video_requests.find((r) => r.id === id);
  if (!request) {
    return NextResponse.json({ error: "의뢰를 찾을 수 없습니다" }, { status: 404 });
  }

  // 배정된 크리에이터가 있으면 본인만 제출 가능
  if (request.assigned_creator_id && request.assigned_creator_id !== creator_id) {
    return forbidden("이 의뢰에 배정된 크리에이터가 아닙니다.");
  }

  // Update submitted_video_url on the request
  request.submitted_video_url = video_url ?? null;
  request.status = "submitted";
  request.updated_at = new Date().toISOString();

  // Also create a delivery record
  const { nanoid } = await import("nanoid");
  db.custom_video_deliveries.push({
    id: nanoid(),
    request_id: id,
    creator_id,
    video_url: video_url ?? "",
    message: message ?? null,
    status: "submitted",
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  });

  saveDb(db);
  return NextResponse.json({ ok: true });
}
