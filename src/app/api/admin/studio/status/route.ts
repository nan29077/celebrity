import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { requireApiRole } from "@/lib/api-auth";

export async function GET() {
  const auth = await requireApiRole("admin");
  if (!auth.ok) return auth.res;

  const db = getDb();

  // 크리에이터 이름 조회 헬퍼
  const nameOf = (id: string | null | undefined) =>
    db.profiles.find((p) => p.id === id)?.name ?? "-";

  // 셀러 스튜디오 노출 신청 중 (enabled=true, approved=false/undefined)
  const pendingVideos = db.videos
    .filter((v) => v.studio_enabled && !v.studio_approved)
    .map((v) => ({
      id: v.id,
      title: v.title,
      creator_name: nameOf(v.creator_id),
      platform: v.platform,
      price: v.price,
      studio_price: v.studio_price,
      studio_enabled: v.studio_enabled,
      studio_approved: v.studio_approved ?? false,
      studio_approved_at: v.studio_approved_at,
      thumbnail_url: v.thumbnail_url,
      created_at: v.created_at,
    }));

  // 셀러 스튜디오 승인 완료 영상
  const approvedVideos = db.videos
    .filter((v) => v.studio_enabled && v.studio_approved)
    .map((v) => ({
      id: v.id,
      title: v.title,
      creator_name: nameOf(v.creator_id),
      platform: v.platform,
      price: v.price,
      studio_price: v.studio_price,
      studio_enabled: v.studio_enabled,
      studio_approved: v.studio_approved ?? false,
      studio_approved_at: v.studio_approved_at,
      thumbnail_url: v.thumbnail_url,
      created_at: v.created_at,
    }));

  // 셀러 스튜디오 의뢰 목록
  const requests = (db.studio_requests ?? []).sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  return NextResponse.json({ pendingVideos, approvedVideos, requests });
}
