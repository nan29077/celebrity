import { NextRequest, NextResponse } from "next/server";
import { tx } from "@/lib/db";
import { markVideoDownloaded } from "@/lib/distribution";
import { requireApiPartner } from "@/lib/api-auth";

/**
 * 배포 참여자가 분배받은 영상을 다운로드(퍼가기) 했음을 기록한다.
 * body: { participation_id? }  — 행위자는 세션에서 읽는다.
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireApiPartner();
  if (!auth.ok) return auth.res;
  const creator_id = auth.user.id;

  const body = await req.json().catch(() => ({}));
  const { participation_id } = body as { participation_id?: string };

  const result = tx<{ status: number; body: unknown }>((db) => {
    // participation_id 우선, 없으면 campaign+creator+deploy로 조회
    let pid = participation_id;
    if (pid) {
      // 남의 참여 건 ID 를 넘겨 다운로드 처리하는 것을 막는다.
      const owned = (db.campaign_participations ?? []).find(
        (x) => x.id === pid && x.creator_id === creator_id
      );
      if (!owned) return { status: 403, body: { error: "권한이 없습니다." } };
    } else {
      const p = (db.campaign_participations ?? []).find(
        (x) =>
          x.campaign_id === params.id &&
          x.creator_id === creator_id &&
          x.status !== "cancelled" &&
          (x.participation_type ?? "deploy") === "deploy"
      );
      pid = p?.id;
    }
    if (!pid) return { status: 404, body: { error: "참여 기록 없음" } };

    const v = markVideoDownloaded(db, pid);
    if (!v) return { status: 404, body: { error: "분배된 영상이 없습니다" } };
    return { status: 200, body: v };
  });

  return NextResponse.json(result.body, { status: result.status });
}
