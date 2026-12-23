import { NextResponse } from "next/server";
import { alertsFor } from "@/lib/alerts";
import { requireApiUser } from "@/lib/api-auth";
import { getDb, tx } from "@/lib/db";

export const dynamic = "force-dynamic";

/** 메뉴 숫자와 알림 목록. 레이아웃은 화면을 옮길 때 다시 그려지지 않아 따로 불러온다. */
export async function GET() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.res;
  return NextResponse.json(alertsFor(getDb(), auth.user));
}

/** 알림을 모두 읽은 것으로 표시한다. */
export async function POST() {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.res;
  const { id } = auth.user;
  if (getDb().notifications?.some((n) => n.user_id === id && !n.read)) {
    tx((db) => {
      for (const n of db.notifications ?? []) if (n.user_id === id) n.read = true;
    });
  }
  return NextResponse.json({ ok: true });
}
