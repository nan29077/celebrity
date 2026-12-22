import { NextRequest, NextResponse } from "next/server";
import { tx } from "@/lib/db";
import { buyerPurchases } from "@/lib/buyer-purchases";
import { requireApiUser } from "@/lib/api-auth";

/** 구매한 본인에게만 원본 영상을 열어 주고 횟수를 센다. */
export async function GET(_: NextRequest, props: { params: Promise<{ id: string }> }) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.res;
  const { id } = await props.params;
  const url = tx((db) => {
    const purchase = buyerPurchases(db, auth.user.id).find((p) => p.id === id);
    if (!purchase?.url) return null;
    const record = db.video_purchases.find((p) => p.id === id) ?? db.shorts_market_purchases?.find((p) => p.id === id);
    if (record) {
      record.download_count = (record.download_count ?? 0) + 1;
      record.updated_at = new Date().toISOString();
    }
    return purchase.url;
  });
  if (!url) return NextResponse.json({ error: "열 수 있는 구매 영상이 없습니다." }, { status: 404 });
  // 원본 파일은 앱 안의 상대 경로다.
  return new NextResponse(null, { status: 303, headers: { Location: url, "Cache-Control": "no-store" } });
}
