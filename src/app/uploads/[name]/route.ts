import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { join } from "node:path";
import { Readable } from "node:stream";
import { NextRequest } from "next/server";
import { requireApiUser } from "@/lib/api-auth";
import { BRAND_EN } from "@/lib/brand";
import { getDb } from "@/lib/db";
import { sampleShortId } from "@/lib/market-samples";
import type { Profile } from "@/lib/schema";
import { UPLOAD_PATH, VIDEO_TYPES } from "@/lib/uploads";

// 새 업로드는 data/celebrity/uploads, 예전 업로드는 public/uploads에 있다.
const DIRECTORIES = [["data", "celebrity", "uploads"], ["public", "uploads"]];

/** 숏폼 마켓의 원본은 판매자, 구매자, 최고관리자만 연다. */
function canOpen(user: Profile, path: string, sampleSlug?: string): boolean {
  if (user.role === "admin") return true;
  const db = getDb();
  const item = db.shorts_market_items?.find((i) => i.original_file === path);
  // 예시 원본은 DB에 등록되지 않았거나 다른 숏폼이 경로를 참조하면 공개하지 않는다.
  if (sampleSlug && item?.id !== sampleShortId(sampleSlug)) return false;
  return !item || item.creator_id === user.id
    || !!db.shorts_market_purchases?.some((p) => p.item_id === item.id && p.buyer_id === user.id && p.status === "completed");
}

export async function GET(req: NextRequest, props: { params: Promise<{ name: string }> }) {
  const auth = await requireApiUser();
  if (!auth.ok) return auth.res;
  const { name } = await props.params;
  const type = VIDEO_TYPES[name.split(".").pop() ?? ""];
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
