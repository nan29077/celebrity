import { NextRequest, NextResponse } from "next/server";
import { tx } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";
import { joinCampaign } from "@/lib/participation";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  // 참여 신청은 크리에이터 본인만. 행위자는 body 가 아니라 세션에서 읽는다.
  const auth = await requireApiRole("creator");
  if (!auth.ok) return auth.res;
  const body = await req.json().catch(() => null);

  // 한 트랜잭션에서 검사와 분배를 끝내 같은 영상이 두 명에게 가지 않게 한다.
  const result = tx((db) => joinCampaign(db, auth.user, id, body?.participation_type ?? "deploy"));
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: result.status });
  return NextResponse.json({ ...result.participation, assigned_video: result.video });
}
