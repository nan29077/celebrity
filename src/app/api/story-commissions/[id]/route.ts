import { NextResponse } from "next/server";
import { requireApiRole, forbidden } from "@/lib/api-auth";
import { tx } from "@/lib/db";
import { displayName } from "@/lib/schema";

export async function PATCH(req: Request, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireApiRole("creator", "admin");
  if (!auth.ok) return auth.res;
  const body = await req.json().catch(() => null);
  if (!["join", "complete"].includes(body?.action)) {
    return NextResponse.json({ error: "잘못된 요청입니다." }, { status: 400 });
  }
  // 제작은 크리에이터가 맡고, 관리자는 완료 처리만 한다.
  if (auth.user.role === "creator" ? !auth.user.is_partner : body.action === "join") return forbidden();
  return tx((db) => {
    const item = db.story_commissions.find((entry) => entry.id === params.id);
    if (!item) return NextResponse.json({ error: "의뢰를 찾을 수 없습니다." }, { status: 404 });
    if (body.action === "join" && item.status === "approved") {
      item.status = "in_progress";
      item.creator_id = auth.user.id;
      item.creator_name = displayName(auth.user);
    } else if (body.action === "complete" && item.status === "in_progress") {
      if (auth.user.role !== "admin" && item.creator_id !== auth.user.id) return forbidden();
      item.status = "completed";
      item.completed_at = Date.now();
    } else {
      return NextResponse.json({ error: "의뢰 상태를 다시 확인해 주세요." }, { status: 409 });
    }
    return NextResponse.json(item);
  });
}
