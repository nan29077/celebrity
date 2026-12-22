"use server";

import { requireRole } from "@/lib/auth";
import { tx } from "@/lib/db";
import { genId } from "@/lib/crypto";
import { displayName } from "@/lib/schema";
import type { LiveBroadcast, LiveBroadcastStatus } from "@/lib/schema";
import { revalidatePath } from "next/cache";

function toEmbedUrl(url: string): string {
  // https://www.youtube.com/watch?v=XXXX → embed
  // https://youtu.be/XXXX → embed
  // https://www.youtube.com/live/XXXX → embed
  let id = "";
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      id = u.pathname.replace("/", "");
    } else if (u.pathname.includes("/live/")) {
      id = u.pathname.split("/live/")[1]?.split("?")[0] ?? "";
    } else {
      id = u.searchParams.get("v") ?? "";
    }
  } catch {
    // fallback: try extracting id from raw string
    const m = url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
    if (m) id = m[1];
  }
  if (!id) return url;
  return `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1`;
}

export async function createLiveBroadcastAction(formData: FormData) {
  const user = requireRole("creator");
  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const youtubeUrl = formData.get("youtube_url") as string;
  const productIds = formData.getAll("product_ids") as string[];

  if (!title?.trim()) return { error: "방송 제목을 입력하세요." };
  if (!youtubeUrl?.trim()) return { error: "YouTube 라이브 URL을 입력하세요." };

  const id = genId();
  const now = new Date().toISOString();
  const broadcast: LiveBroadcast = {
    id,
    creator_id: user.id,
    creator_name: displayName(user),
    title: title.trim(),
    description: description?.trim() ?? "",
    youtube_url: youtubeUrl.trim(),
    embed_url: toEmbedUrl(youtubeUrl.trim()),
    status: "scheduled",
    products: productIds,
    broadcast_url: `/live/${id}`,
    created_at: now,
    updated_at: now,
  };

  tx((db) => {
    if (!db.live_broadcasts) db.live_broadcasts = [];
    db.live_broadcasts.push(broadcast);
  });

  revalidatePath("/creator/live-commerce");
  return { success: true, id, broadcast_url: `/live/${id}` };
}

export async function updateLiveBroadcastStatusAction(id: string, status: LiveBroadcastStatus) {
  requireRole("creator");
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id);
    if (b) {
      b.status = status;
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath("/creator/live-commerce");
  return { success: true };
}

export async function updateLiveBroadcastInfoAction(
  id: string,
  fields: { title?: string; description?: string; youtube_url?: string }
) {
  requireRole("creator");
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id);
    if (b) {
      if (fields.title !== undefined) b.title = fields.title;
      if (fields.description !== undefined) b.description = fields.description;
      if (fields.youtube_url !== undefined) {
        b.youtube_url = fields.youtube_url;
        // Re-derive embed_url
        let embedId = "";
        try {
          const u = new URL(fields.youtube_url);
          if (u.hostname.includes("youtu.be")) embedId = u.pathname.replace("/", "");
          else if (u.pathname.includes("/live/")) embedId = u.pathname.split("/live/")[1]?.split("?")[0] ?? "";
          else embedId = u.searchParams.get("v") ?? "";
        } catch {
          const m = fields.youtube_url.match(/(?:v=|youtu\.be\/|\/live\/)([^&?/]+)/);
          if (m) embedId = m[1];
        }
        b.embed_url = embedId ? `https://www.youtube.com/embed/${embedId}?rel=0&modestbranding=1` : fields.youtube_url;
      }
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath("/creator/live-commerce");
  return { success: true };
}

export async function updateLiveBroadcastProductsAction(id: string, productIds: string[]) {
  requireRole("creator");
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id);
    if (b) {
      b.products = productIds;
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath("/creator/live-commerce");
  revalidatePath(`/creator/live-commerce/${id}/products`);
  return { success: true };
}

export async function addProductToBroadcastAction(broadcastId: string, productId: string) {
  requireRole("creator");
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === broadcastId);
    if (b && !b.products.includes(productId)) {
      b.products = [...b.products, productId];
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath(`/creator/live-commerce/${broadcastId}/products`);
  revalidatePath("/creator/live-commerce");
  return { success: true };
}

export async function removeProductFromBroadcastAction(broadcastId: string, productId: string) {
  requireRole("creator");
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === broadcastId);
    if (b) {
      b.products = b.products.filter((pid) => pid !== productId);
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath(`/creator/live-commerce/${broadcastId}/products`);
  revalidatePath("/creator/live-commerce");
  return { success: true };
}
