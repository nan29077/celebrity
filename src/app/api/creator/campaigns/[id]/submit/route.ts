import { NextRequest, NextResponse } from "next/server";
import { tx } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";
import { submitWork } from "@/lib/participation";
import { typeOf } from "@/lib/participation-rules";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  // 제출은 크리에이터 본인만. 행위자는 body 가 아니라 세션에서 읽는다.
  const auth = await requireApiRole("creator");
  if (!auth.ok) return auth.res;
  const body = await req.json().catch(() => null);
  if (body?.type !== "video" && body?.type !== "deploy") {
    return NextResponse.json({ error: "type은 video 또는 deploy" }, { status: 400 });
  }

  // 한 캠페인에 두 유형으로 참여할 수 있으므로 유형이 같은 참여 건에만 제출한다.
  const type = body.type === "deploy" ? "deploy" : "video_production";
  const result = tx((db) => submitWork(db, auth.user, (p) => p.campaign_id === id && typeOf(p) === type, {
    link: type === "deploy" ? body.deploy_link : body.video_url,
    note: body.note,
    file: { data: body.video_file_data, name: body.video_file_name, type: body.video_file_type },
  }));
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: result.status });
  return NextResponse.json(result.participation);
}
