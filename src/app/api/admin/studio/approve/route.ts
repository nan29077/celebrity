import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireApiRole } from "@/lib/api-auth";
import { audit, notify } from "@/lib/services";

export async function POST(req: NextRequest) {
  const auth = await requireApiRole("admin");
  if (!auth.ok) return auth.res;

  const body = await req.json().catch(() => null);
  const { video_id, action } = body ?? {};
  const reason = typeof body?.reason === "string" ? body.reason.trim().slice(0, 300) : "";
  if (action !== "approve" && action !== "reject") {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }

  const db = getDb();
  const video = db.videos?.find((v) => v.id === video_id);
  if (!video) {
    return NextResponse.json({ error: "영상을 찾을 수 없습니다." }, { status: 404 });
  }

  if (action === "approve" && !video.studio_enabled) {
    return NextResponse.json({ error: "크리에이터가 신청을 취소한 영상입니다." }, { status: 409 });
  }

  const stopped = video.studio_approved;
  if (action === "approve") {
    video.studio_approved = true;
    video.studio_approved_at = new Date().toISOString();
  } else {
    video.studio_approved = false;
    video.studio_enabled = false;
    video.studio_approved_at = undefined;
  }
  video.updated_at = new Date().toISOString();

  notify(db, video.creator_id, `[${video.title}] 셀러 스튜디오 ${action === "approve" ? "판매 신청이 승인되었습니다."
    : `${stopped ? "노출이 해제되었습니다" : "판매 신청이 반려되었습니다"}.${reason ? ` 사유: ${reason}` : ""}`}`, "/creator/videos");
  audit(db, { actorId: auth.user.id, action: `studio_${action}`, targetTable: "videos", targetId: video.id });
  saveDb(db);
  revalidatePath("/admin/studio");
  revalidatePath("/admin/videos");
  return NextResponse.json(video);
}
