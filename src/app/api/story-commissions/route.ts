import { NextResponse } from "next/server";
import { requireApiRole } from "@/lib/api-auth";
import { getDb } from "@/lib/db";

export async function GET() {
  const auth = await requireApiRole("creator", "admin");
  if (!auth.ok) return auth.res;
  return NextResponse.json(getDb().story_commissions);
}
