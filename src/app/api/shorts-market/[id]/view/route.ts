import { NextRequest, NextResponse } from "next/server";
import { getDb, tx } from "@/lib/db";

/** 숏폼 조회수. 화면이 한 번 열릴 때 방문마다 한 번 부른다. 판매자 본인의 조회는 화면에서 부르지 않는다. */
export async function POST(_: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const listed = getDb().shorts_market_items?.some((i) => i.id === id && i.status === "approved");
  if (!listed) return new NextResponse(null, { status: 404 });
  tx((db) => { db.shorts_market_items.find((i) => i.id === id)!.views += 1; });
  return new NextResponse(null, { status: 204 });
}
