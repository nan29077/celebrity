import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { BRAND_EN } from "@/lib/brand";
import { linkedRequest } from "@/lib/custom-requests";
import { getDb } from "@/lib/db";
import { sampleShortId } from "@/lib/market-samples";
import type { Profile } from "@/lib/schema";
import { FILE_TYPES, UPLOAD_PATH } from "@/lib/uploads";

// 새 업로드는 data/celebrity/uploads, 예전 업로드는 public/uploads에 있다.
const DIRECTORIES = [["data", "celebrity", "uploads"], ["public", "uploads"]];

/** 숏폼 마켓의 원본은 판매자, 구매자, 최고관리자만, 의뢰 첨부는 의뢰자와 선정된 크리에이터만 연다. */
function canOpen(user: Profile, path: string, sampleSlug?: string): boolean {
  if (user.role === "admin") return true;
  const db = getDb();
  const item = db.shorts_market_items?.find((i) => i.original_file === path);
  const request = db.custom_requests?.find((r) => r.attachments?.some((a) => a.url === path));
  if (request) return request.buyerId === user.id || linkedRequest(db, request.id)?.assigned_creator_id === user.id;
  const video = db.videos.find((v) => v.original_video_url === path);
  if (video) {
    return video.creator_id === user.id
      || db.video_purchases.some((p) => p.video_id === video.id && p.buyer_id === user.id && p.status === "completed");
  }
  const upload = db.uploads?.find((u) => u.url === path);
  // 구매자가 올렸지만 아직 의뢰에 붙이지 않은 파일은 본인만 연다.
  if (upload && upload.user_id !== user.id && db.profiles.find((p) => p.id === upload.user_id)?.role === "buyer") return false;
  // 예시 원본은 DB에 등록되지 않았거나 다른 숏폼이 경로를 참조하면 공개하지 않는다.
  if (sampleSlug && item?.id !== sampleShortId(sampleSlug)) return false;
  return !item || item.creator_id === user.id
    || !!db.shorts_market_purchases?.some((p) => p.item_id === item.id && p.buyer_id === user.id && p.status === "completed");
}

export async function GET(req: NextRequest, props: { params: Promise<{ name: string }> }) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.res;
  const { name } = await props.params;
  const type = Object.hasOwn(FILE_TYPES, name.split(".").pop() ?? "") ? FILE_TYPES[name.split(".").pop() as keyof typeof FILE_TYPES] : null;
  const sampleSlug = /^market-([a-z0-9-]+)\.mp4$/.exec(name)?.[1];
  if (!type || !UPLOAD_PATH.test(`/uploads/${name}`) || !canOpen(auth.user, `/uploads/${name}`, sampleSlug)) return new Response("Not found", { status: 404 });

  const directories = sampleSlug ? [["media", "market-originals"]] : DIRECTORIES;
  for (const parts of directories) {
    const path = join(process.cwd(), ...parts, name);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile()) continue;

    const headers: Record<string, string> = {
      "Content-Type": type,
      "Accept-Ranges": "bytes",
      ...(req.nextUrl.searchParams.has("download") && { "Content-Disposition": `attachment; filename="${BRAND_EN.toLowerCase()}-${name}"` }),
      "Cache-Control": "private, max-age=3600",
      "Content-Security-Policy": "default-src 'none'; media-src 'self'; style-src 'unsafe-inline'",
    };
    let start = 0;
    let end = info.size - 1;
    let status = 200;
    const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
    if (range && (range[1] || range[2])) {
      if (range[1]) {
        start = Number(range[1]);
        if (range[2]) end = Math.min(end, Number(range[2]));
      } else start = Math.max(0, info.size - Number(range[2]));
      if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${info.size}` } });
      status = 206;
      headers["Content-Range"] = `bytes ${start}-${end}/${info.size}`;
    }
    headers["Content-Length"] = String(end - start + 1);
    return new Response(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, { status, headers });
  }
  return new Response("Not found", { status: 404 });
}
