import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb, tx } from "@/lib/db";
import { shortsOnSale } from "@/lib/market-purchase";

const DAY = 86_400;
const MINUTE = 60_000;
/** 한 숏폼에 1분 동안 반영하는 조회수. 자동 요청으로 숫자가 부풀지 않게 막는다. */
const PER_MINUTE = 60;
const recent = new Map<string, { count: number; until: number }>();

function tooMany(id: string): boolean {
  const now = Date.now();
  const entry = recent.get(id);
  if (!entry || entry.until <= now) {
    if (recent.size > 1000) for (const [key, value] of recent) if (value.until <= now) recent.delete(key);
    recent.set(id, { count: 1, until: now + MINUTE });
    return false;
  }
  entry.count += 1;
  return entry.count > PER_MINUTE;
}

/** 숏폼 조회수. 같은 브라우저는 하루에 한 번만 세고 판매자 본인의 조회는 세지 않는다. */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const db = getDb();
  const item = db.shorts_market_items?.find((i) => i.id === id);
  if (!shortsOnSale(db, item)) return new NextResponse(null, { status: 404 });
  const res = new NextResponse(null, { status: 204 });
  if (req.cookies.has("crevio_viewed") || (await getCurrentUser())?.id === item.creator_id || tooMany(id)) return res;
  tx((db) => {
    const found = db.shorts_market_items.find((i) => i.id === id);
    if (found) found.views += 1;
  });
  res.cookies.set("crevio_viewed", "1", { path: `/api/shorts-market/${id}`, maxAge: DAY, httpOnly: true, sameSite: "lax" });
  return res;
}
