import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { nanoid } from "nanoid";
import { requireApiRole } from "@/lib/api-auth";
import { cleanText } from "@/lib/input";
import { notify } from "@/lib/services";
import { displayName, type AdCampaign, type Profile } from "@/lib/schema";

// 게시 전이거나 취소된 캠페인은 크리에이터에게 없는 것으로 보인다.
const canSee = (user: Profile, campaign: AdCampaign) =>
  user.role === "admin" || ["recruiting", "published", "in_progress", "submitted", "completed"].includes(campaign.status);

export async function GET(_: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireApiRole("admin", "creator");
  if (!auth.ok) return auth.res;

  const db = getDb();
  const campaign = db.ad_campaigns.find((c) => c.id === params.id);
  if (!campaign || !canSee(auth.user, campaign)) {
    return NextResponse.json({ error: "캠페인을 찾을 수 없습니다." }, { status: 404 });
  }
  const comments = (db.campaign_comments ?? []).filter(
    (c) => c.campaign_id === params.id
  );
  return NextResponse.json(comments);
}

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  // 작성자 정보(author_*)는 body 를 신뢰하지 않고 세션에서 채운다.
  const auth = await requireApiRole("admin", "creator");
  if (!auth.ok) return auth.res;
  const user = auth.user;

  const content = cleanText((await req.json().catch(() => null))?.content);
  const db = getDb();

  if (!content) {
    return NextResponse.json({ error: "댓글은 1자 이상 2,000자 이하로 입력해 주세요." }, { status: 400 });
  }

  const campaign = db.ad_campaigns.find((c) => c.id === params.id);
  if (!campaign || !canSee(user, campaign)) {
    return NextResponse.json({ error: "캠페인을 찾을 수 없습니다." }, { status: 404 });
  }
  const comment = {
    id: nanoid(),
    campaign_id: params.id,
    author_id: user.id,
    author_name: displayName(user),
    author_role: user.role as "admin" | "creator",
    content,
    created_at: new Date().toISOString(),
  };

  if (!db.campaign_comments) db.campaign_comments = [];
  db.campaign_comments.push(comment);
  // 운영팀 공지는 참여 중인 크리에이터에게 알린다.
  if (user.role === "admin") {
    for (const p of db.campaign_participations ?? []) {
      if (p.campaign_id === campaign.id && !["cancelled", "completed"].includes(p.status)) {
        notify(db, p.creator_id, `[${campaign.title}] 캠페인 채팅에 운영팀 글이 올라왔습니다.`, "/creator/campaigns?tab=my");
      }
    }
  }
  saveDb(db);

  return NextResponse.json(comment);
}
