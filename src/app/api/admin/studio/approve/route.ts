import { NextRequest, NextResponse } from "next/server";
import { getDb, saveDb } from "@/lib/db";
import { revalidatePath } from "next/cache";
import { requireApiRole } from "@/lib/api-auth";

export async function POST(req: NextRequest) {
  const auth = requireApiRole("admin");
  if (!auth.ok) return auth.res;

  const db = getDb();
  const { video_id, action } = (await req.json()) as {
    video_id: string;
    action: "approve" | "reject";
  };

  const video = db.videos?.find((v) => v.id === video_id);
  if (!video) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  if (action === "approve") {
    video.studio_approved = true;
    video.studio_approved_at = new Date().toISOString();
  } else {
    video.studio_approved = false;
    video.studio_enabled = false;
    video.studio_approved_at = undefined;
  }
  video.updated_at = new Date().toISOString();

  saveDb(db);
  revalidatePath("/admin/studio");
  revalidatePath("/admin/videos");
  return NextResponse.json(video);
}
