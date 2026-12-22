import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { nanoid } from "nanoid";
import { requireApiRole } from "@/lib/api-auth";

export async function GET(
  _: NextRequest,
  { params }: { params: { id: string } }
) {
  const auth = requireApiRole();
  if (!auth.ok) return auth.res;

  const db = getDb();
  const comments = (db.campaign_comments ?? []).filter(
    (c) => c.campaign_id === params.id
  );
  return NextResponse.json(comments);
}

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  // 작성자 정보(author_*)는 body 를 신뢰하지 않고 세션에서 채운다.
  const auth = requireApiRole("admin", "advertiser", "creator");
  if (!auth.ok) return auth.res;
  const user = auth.user;

  const db = getDb();
  const body = await req.json().catch(() => ({}));

  if (!body.content) {
    return NextResponse.json({ error: "필수 필드 누락" }, { status: 400 });
  }

  const campaign = db.ad_campaigns.find((c) => c.id === params.id);
  if (!campaign) {
    return NextResponse.json({ error: "캠페인을 찾을 수 없습니다." }, { status: 404 });
  }
  // 광고주는 자기 캠페인에만 댓글을 남길 수 있다.
  if (user.role === "advertiser" && campaign.advertiser_id !== user.id) {
    return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
  }

  const comment = {
    id: nanoid(),
    campaign_id: params.id,
    author_id: user.id,
    author_name: user.name,
    author_role: user.role as "admin" | "creator" | "advertiser",
    content: body.content,
    created_at: new Date().toISOString(),
  };

  if (!db.campaign_comments) db.campaign_comments = [];
  db.campaign_comments.push(comment);
  saveDb(db);

  return NextResponse.json(comment);
}
