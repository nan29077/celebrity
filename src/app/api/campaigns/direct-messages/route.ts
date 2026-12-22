import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { nanoid } from "nanoid";
import { requireApiRole, canAccessParticipation, forbidden } from "@/lib/api-auth";
import type { CampaignDirectMessage } from "@/lib/schema";

// GET /api/campaigns/direct-messages?participation_id=...
export async function GET(req: NextRequest) {
  const auth = requireApiRole("admin", "advertiser", "creator");
  if (!auth.ok) return auth.res;

  const { searchParams } = new URL(req.url);
  const participationId = searchParams.get("participation_id");
  const campaignId = searchParams.get("campaign_id");
  const creatorId = searchParams.get("creator_id");

  const db = getDb();
  let messages = db.campaign_direct_messages ?? [];

  if (participationId) {
    const participation = (db.campaign_participations ?? []).find((p) => p.id === participationId);
    if (!participation) {
      return NextResponse.json({ error: "참여 기록을 찾을 수 없습니다." }, { status: 404 });
    }
    if (!canAccessParticipation(db, auth.user, participation)) return forbidden();
    messages = messages.filter((m) => m.participation_id === participationId);
  } else if (campaignId && creatorId) {
    // 크리에이터는 자기 스레드만, 광고주는 자기 캠페인만 열람 가능
    if (auth.user.role === "creator" && creatorId !== auth.user.id) return forbidden();
    if (auth.user.role === "advertiser") {
      const campaign = db.ad_campaigns.find((c) => c.id === campaignId);
      if (!campaign || campaign.advertiser_id !== auth.user.id) return forbidden();
    }
    messages = messages.filter(
      (m) => m.campaign_id === campaignId && m.creator_id === creatorId
    );
  } else if (auth.user.role !== "admin") {
    // 필터 없는 전체 조회는 관리자만
    return forbidden();
  }

  return NextResponse.json(messages);
}

// POST /api/campaigns/direct-messages
export async function POST(req: NextRequest) {
  // 발신자(from_role/from_name)는 body 를 신뢰하지 않고 세션에서 채운다.
  const auth = requireApiRole("admin", "advertiser", "creator");
  if (!auth.ok) return auth.res;
  const user = auth.user;

  const db = getDb();
  const body = await req.json().catch(() => ({}));

  const { participation_id, content } = body;

  if (!participation_id || !content) {
    return NextResponse.json({ error: "필수 필드 누락" }, { status: 400 });
  }

  // 스레드의 campaign_id / creator_id 는 body 대신 참여 기록에서 확정한다.
  const participation = (db.campaign_participations ?? []).find((p) => p.id === participation_id);
  if (!participation) {
    return NextResponse.json({ error: "참여 기록을 찾을 수 없습니다." }, { status: 404 });
  }
  if (!canAccessParticipation(db, user, participation)) return forbidden();

  const from_role = user.role as "advertiser" | "admin" | "creator";

  const msg: CampaignDirectMessage = {
    id: nanoid(),
    campaign_id: participation.campaign_id,
    participation_id,
    creator_id: participation.creator_id,
    from_role,
    from_name: user.name,
    content,
    created_at: new Date().toISOString(),
    read: false,
  };

  if (!db.campaign_direct_messages) db.campaign_direct_messages = [];
  db.campaign_direct_messages.push(msg);

  // Mark messages from opposite role as read
  db.campaign_direct_messages.forEach((m) => {
    if (m.participation_id === participation_id && m.from_role !== from_role) {
      m.read = true;
    }
  });

  saveDb(db);

  return NextResponse.json(msg);
}

// PATCH /api/campaigns/direct-messages - mark as read
export async function PATCH(req: NextRequest) {
  // 읽음 처리 주체(reader_role)도 세션에서 읽는다.
  const auth = requireApiRole("admin", "advertiser", "creator");
  if (!auth.ok) return auth.res;
  const reader_role = auth.user.role;

  const db = getDb();
  const body = await req.json().catch(() => ({}));
  const { participation_id } = body;

  if (!participation_id) {
    return NextResponse.json({ error: "필수 필드 누락" }, { status: 400 });
  }

  const participation = (db.campaign_participations ?? []).find((p) => p.id === participation_id);
  if (!participation) {
    return NextResponse.json({ error: "참여 기록을 찾을 수 없습니다." }, { status: 404 });
  }
  if (!canAccessParticipation(db, auth.user, participation)) return forbidden();

  if (!db.campaign_direct_messages) db.campaign_direct_messages = [];

  // Mark all messages sent by the other side as read
  db.campaign_direct_messages.forEach((m) => {
    if (m.participation_id === participation_id && m.from_role !== reader_role) {
      m.read = true;
    }
  });

  saveDb(db);
  return NextResponse.json({ ok: true });
}
