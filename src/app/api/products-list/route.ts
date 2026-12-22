import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";

export async function GET() {
  // 라이브커머스 상품 선택 등 로그인 화면에서만 사용된다.
  const auth = await requireApiRole();
  if (!auth.ok) return auth.res;

  const db = getDb();
  const products = (db.products ?? [])
    .filter((p) => p.sell_status === "selling" && p.display_status === "displayed")
    .map((p) => ({
      id: p.id,
      name: p.name,
      price: p.price,
      main_image_url: p.main_image_url,
      summary: p.summary,
    }));
  return NextResponse.json(products);
}
