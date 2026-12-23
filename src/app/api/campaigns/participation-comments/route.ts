import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { requireApiRole, canAccessParticipation, forbidden } from "@/lib/api-auth";
import { cleanText } from "@/lib/input";
import { notify } from "@/lib/services";
import { displayName, type ParticipationComment } from "@/lib/schema";

export const dynamic = "force-dynamic";

// GET /api/campaigns/participation-comments?participation_id=X
export async function GET(req: NextRequest) {
  const auth = await requireApiRole("admin", "creator");
  if (!auth.ok) return auth.res;

  const db = getDb();
  const { searchParams } = new URL(req.url);
  const participationId = searchParams.get("participation_id");

  if (!participationId) {
    return NextResponse.json({ error: "participation_id 필요" }, { status: 400 });
  }

  const participation = (db.campaign_participations ?? []).find((p) => p.id === participationId);
  if (!participation) {
    return NextResponse.json({ error: "참여 기록을 찾을 수 없습니다." }, { status: 404 });
  }
  if (!canAccessParticipation(db, auth.user, participation)) return forbidden();

  const comments = (db.participation_comments ?? []).filter(
    (c) => c.participation_id === participationId
  );
  return NextResponse.json(comments);
}

// POST /api/campaigns/participation-comments
// Body: { participation_id, content }
export async function POST(req: NextRequest) {
  const auth = await requireApiRole("admin", "creator");
  if (!auth.ok) return auth.res;
  const user = auth.user;

  const body = await req.json().catch(() => null);
  const db = getDb();
  const participation_id = body?.participation_id;
  const content = cleanText(body?.content);

  if (!participation_id || !content) {
    return NextResponse.json({ error: "댓글은 1자 이상 2,000자 이하로 입력해 주세요." }, { status: 400 });
  }

  const participation = (db.campaign_participations ?? []).find(
    (p) => p.id === participation_id
  );
  if (!participation) {
    return NextResponse.json({ error: "참여 기록을 찾을 수 없습니다." }, { status: 404 });
  }
  if (!canAccessParticipation(db, user, participation)) return forbidden();

  const comment: ParticipationComment = {
    id: `pc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    participation_id,
    campaign_id: participation.campaign_id,
    author_id: user.id,
    author_name: displayName(user),
    author_role: user.role as "creator" | "admin",
    content,
    created_at: new Date().toISOString(),
  };

  if (!db.participation_comments) db.participation_comments = [];
  db.participation_comments.push(comment);
  if (user.role === "admin") {
    const title = db.ad_campaigns.find((c) => c.id === participation.campaign_id)?.title ?? "캠페인";
    notify(db, participation.creator_id, `[${title}] 운영팀이 반려 사유에 댓글을 남겼습니다.`, "/creator/campaigns?tab=my");
  }
  saveDb(db);

  return NextResponse.json(comment);
}
