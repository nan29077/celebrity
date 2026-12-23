import { NextRequest, NextResponse } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { sellerOpen } from "@/lib/market-purchase";
import { cleanText } from "@/lib/input";
import { addMessage, deletedMessages, deleteMessage, liveMessages, markViewer, roomTotals, watching } from "@/lib/live-room";
import { displayName } from "@/lib/schema";

type Props = { params: Promise<{ id: string }> };

async function findBroadcast(props: Props) {
  const { id } = await props.params;
  const db = getDb();
  return db.live_broadcasts?.find((b) => b.id === id && sellerOpen(db, b.creator_id));
}
const missing = () => NextResponse.json({ error: "방송을 찾을 수 없습니다." }, { status: 404 });

/** 새 채팅과 시청자 수. 방송 화면이 몇 초마다 부르며, 이 요청이 시청 중이라는 신호도 된다. */
export async function GET(req: NextRequest, props: Props) {
  const broadcast = await findBroadcast(props);
  if (!broadcast) return missing();
  const user = await getCurrentUser();
  const query = req.nextUrl.searchParams;
  const guest = query.get("viewer") ?? "";
  // 방송한 크리에이터는 시청자로 세지 않는다.
  if (broadcast.status === "live" && user?.id !== broadcast.creator_id) {
    if (user) markViewer(broadcast.id, `user:${user.id}`);
    else if (/^[\w-]{16,40}$/.test(guest)) markViewer(broadcast.id, `guest:${guest}`);
  }
  const after = Number(query.get("after"));
  return NextResponse.json({
    status: broadcast.status,
    watching: broadcast.status === "live" ? watching(broadcast.id) : 0,
    total: roomTotals(broadcast.id).messages,
    messages: liveMessages(broadcast, user?.id, Number.isSafeInteger(after) && after > 0 ? after : 0),
    deleted: deletedMessages(broadcast.id),
  }, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(req: NextRequest, props: Props) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.res;
  const broadcast = await findBroadcast(props);
  if (!broadcast) return missing();
  if (broadcast.status !== "live") return NextResponse.json({ error: "방송 중에만 채팅할 수 있습니다." }, { status: 409 });
  const text = cleanText((await req.json().catch(() => null))?.text, 200);
  if (!text) return NextResponse.json({ error: "채팅은 200자 이하로 입력하세요." }, { status: 400 });
  if (!addMessage(broadcast.id, { id: auth.user.id, name: displayName(auth.user) }, text)) {
    return NextResponse.json({ error: "잠시 뒤에 다시 보내 주세요." }, { status: 429 });
  }
  return NextResponse.json({ ok: true });
}

/** 방송한 크리에이터와 최고관리자는 부적절한 채팅을 지울 수 있다. */
export async function DELETE(req: NextRequest, props: Props) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.res;
  const broadcast = await findBroadcast(props);
  if (!broadcast) return missing();
  if (auth.user.role !== "admin" && auth.user.id !== broadcast.creator_id) {
    return NextResponse.json({ error: "권한이 없습니다." }, { status: 403 });
  }
  deleteMessage(broadcast.id, Number(req.nextUrl.searchParams.get("message")) || 0);
  return NextResponse.json({ ok: true });
}
