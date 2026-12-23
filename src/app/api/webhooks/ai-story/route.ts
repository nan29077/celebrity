import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { receiveStory, storyIntakeReady, storyRequest, validStorySignature } from "@/lib/ai-story";
import { getDb, tx } from "@/lib/db";

// AI스토리가 동화 제작 의뢰를 보내는 주소. 서명 방법은 최고관리자의 AI스토리 연동 화면에 안내한다.
export const dynamic = "force-dynamic";

const MAX_BODY = 64 * 1024;

export async function POST(req: Request) {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  const settings = getDb().settings.ai_story;
  if (!storyIntakeReady(settings)) return NextResponse.json({ ok: false, error: "not_enabled" }, { status: 503 });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return NextResponse.json({ ok: false, error: "too_large" }, { status: 413 });
  if (!validStorySignature(settings.webhook_secret, req.headers.get("x-ai-story-timestamp"), req.headers.get("x-ai-story-signature"), raw)) {
    return NextResponse.json({ ok: false, error: "invalid_signature" }, { status: 401 });
  }
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return NextResponse.json({ ok: false, error: "invalid_json" }, { status: 400 });
  }
  const parsed = storyRequest.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: "invalid_payload", fields: parsed.error.issues.map((i) => i.path.join(".")) }, { status: 400 });
  }
  const { campaign, duplicate } = tx((db) => receiveStory(db, parsed.data));
  revalidatePath("/admin/ai-story");
  revalidatePath("/admin/campaigns");
  return NextResponse.json({ ok: true, duplicate, campaign_id: campaign.id, status: campaign.status });
}
