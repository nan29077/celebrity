import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { requireApiRole } from "@/lib/api-auth";
import { reviewParticipation } from "@/lib/review-participation";

export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const params = await props.params;
  const auth = await requireApiRole("admin");
  if (!auth.ok) return auth.res;
  const body = await req.json().catch(() => null);
  if (!body || typeof body.expected_status !== "string" || !["approve", "reject"].includes(body.decision)) {
    return NextResponse.json({ error: "검수 단계와 처리 방법을 확인해 주세요." }, { status: 400 });
  }
  const result = reviewParticipation(auth.user, params.id, body.expected_status,
    body.decision, typeof body.reason === "string" ? body.reason : "");
  if (!result.ok) return NextResponse.json({ error: result.message }, { status: 409 });
  revalidatePath("/admin/campaigns", "layout");
  revalidatePath("/creator/campaigns", "layout");
  return NextResponse.json(result.participation);
}
