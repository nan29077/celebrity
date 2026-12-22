import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  // 제출은 크리에이터 본인만. 행위자는 body 가 아니라 세션에서 읽는다.
  const auth = requireApiRole("creator");
  if (!auth.ok) return auth.res;
  const creator_id = auth.user.id;

  const db = getDb();
  const body = await req.json();
  const {
    type,
    video_url,
    video_file_data,
    video_file_name,
    video_file_type,
    deploy_link,
    note,
  } = body;
  // type: "video" | "deploy"

  if (!type) {
    return NextResponse.json({ error: "type 필요" }, { status: 400 });
  }

  // type(video/deploy)에 맞는 참여 유형으로 정확히 조회 (한 캠페인에 두 유형 참여 가능)
  const wantType = type === "deploy" ? "deploy" : "video_production";
  const candidates = (db.campaign_participations ?? []).filter(
    (p) => p.campaign_id === params.id && p.creator_id === creator_id
  );
  const p =
    candidates.find((p) => (p.participation_type ?? "deploy") === wantType) ??
    candidates[0];
  if (!p) {
    return NextResponse.json({ error: "참여 기록 없음" }, { status: 404 });
  }

  if (type === "video") {
    if (!video_url) {
      return NextResponse.json({ error: "video_url 필요" }, { status: 400 });
    }
    p.status = "video_submitted";
    p.video_url = video_url;
    p.video_note = note ?? undefined;
    if (video_file_data) {
      p.video_file_data = video_file_data;
      p.video_file_name = video_file_name ?? null;
      p.video_file_type = video_file_type ?? null;
    }
  } else if (type === "deploy") {
    // deploy-only 참여(participation_type === "deploy")는 "applied" 상태에서도 제출 가능
    const isDeployOnly = p.participation_type === "deploy";
    const allowedStatuses = isDeployOnly
      ? ["applied", "accepted", "deploy_rejected"]
      : ["video_approved", "deploy_rejected"];
    if (!allowedStatuses.includes(p.status)) {
      return NextResponse.json(
        { error: isDeployOnly ? "배포 링크를 제출할 수 없는 상태입니다" : "영상 승인 후 배포 신청 가능합니다" },
        { status: 400 }
      );
    }
    p.status = "deploy_submitted";
    p.rejection_reason = undefined;
    p.deploy_link = deploy_link ?? undefined;
    p.deploy_note = note ?? undefined;
  } else {
    return NextResponse.json({ error: "type은 video 또는 deploy" }, { status: 400 });
  }

  p.updated_at = new Date().toISOString();
  saveDb(db);

  return NextResponse.json(p);
}
