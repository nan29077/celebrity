import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/api-auth";
import { getDb } from "@/lib/db";
import { hidePersonal } from "@/lib/participation";

// 크리에이터는 신청할 수 있는 의뢰와 자신이 맡은 의뢰만 본다. 의뢰한 가족의 정보는 맡은 뒤에 열린다.
export async function GET() {
  const auth = await requireApiRole("creator", "admin");
  if (!auth.ok) return auth.res;
  const items = getDb().story_commissions;
  if (auth.user.role === "admin") return NextResponse.json(items);
  if (!auth.user.is_partner) return NextResponse.json([]);
  return NextResponse.json(items
    .filter((item) => item.status === "approved" || item.creator_id === auth.user.id)
    .map((item) => (item.creator_id === auth.user.id ? item : hidePersonal(item))));
}
