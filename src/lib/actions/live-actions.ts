"use server";

import { requirePartner } from "@/lib/auth";
import { tx } from "@/lib/db";
import { genId } from "@/lib/crypto";
import { displayName } from "@/lib/schema";
import type { LiveBroadcast, LiveBroadcastStatus } from "@/lib/schema";
import { cleanText } from "@/lib/input";
import { youtubeId } from "@/lib/youtube";
import { revalidatePath } from "next/cache";

const embedUrl = (id: string) => `https://www.youtube.com/embed/${id}?rel=0&modestbranding=1`;
const BAD_URL = "YouTube 영상 또는 라이브 주소를 확인해 주세요.";

export async function createLiveBroadcastAction(formData: FormData) {
  const user = await requirePartner();
  const title = formData.get("title") as string;
  const description = formData.get("description") as string;
  const youtubeUrl = formData.get("youtube_url") as string;
  const productIds = formData.getAll("product_ids") as string[];

  if (!cleanText(title, 100)) return { error: "방송 제목을 100자 이하로 입력하세요." };
  if (!youtubeUrl?.trim()) return { error: "YouTube 라이브 URL을 입력하세요." };

  const videoId = youtubeId(youtubeUrl.trim());
  if (!videoId) return { error: BAD_URL };

  const id = genId();
  const now = new Date().toISOString();
  const broadcast: LiveBroadcast = {
    id,
    creator_id: user.id,
    creator_name: displayName(user),
    title: title.trim(),
    description: description?.trim().slice(0, 2000) ?? "",
    youtube_url: youtubeUrl.trim(),
    embed_url: embedUrl(videoId),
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
  const user = await requirePartner();
  if (!["scheduled", "live", "ended"].includes(status)) return { error: "방송 상태를 확인해 주세요." };
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id && b.creator_id === user.id);
    if (b) {
      b.status = status;
      if (status === "live") b.started_at ??= new Date().toISOString();
      b.ended_at = status === "ended" ? new Date().toISOString() : undefined;
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath("/creator/live-commerce");
  revalidatePath(`/live/${id}`);
  revalidatePath("/live-market");
  return { success: true };
}

export async function updateLiveBroadcastInfoAction(
  id: string,
  fields: { title?: string; description?: string; youtube_url?: string }
) {
  const user = await requirePartner();
  const videoId = fields.youtube_url === undefined ? null : youtubeId(fields.youtube_url);
  if (fields.youtube_url !== undefined && !videoId) return { error: BAD_URL };
  if (fields.title !== undefined && !cleanText(fields.title, 100)) return { error: "방송 제목을 100자 이하로 입력하세요." };
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id && b.creator_id === user.id);
    if (b) {
      if (fields.title !== undefined) b.title = fields.title.trim();
      if (fields.description !== undefined) b.description = String(fields.description).trim().slice(0, 2000);
      if (fields.youtube_url !== undefined) {
        if (b.replay_url && !b.youtube_url) {
          delete b.replay_url;
          delete b.thumbnail_url;
          delete b.media_note;
        }
        b.youtube_url = fields.youtube_url.trim();
        b.embed_url = embedUrl(videoId!);
      }
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath("/creator/live-commerce");
  revalidatePath(`/live/${id}`);
  revalidatePath("/live-market");
  return { success: true };
}

export async function updateLiveBroadcastProductsAction(id: string, productIds: string[]) {
  const user = await requirePartner();
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id && b.creator_id === user.id);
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
  const user = await requirePartner();
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === broadcastId && b.creator_id === user.id);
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
  const user = await requirePartner();
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === broadcastId && b.creator_id === user.id);
    if (b) {
      b.products = b.products.filter((pid) => pid !== productId);
      b.updated_at = new Date().toISOString();
    }
  });
  revalidatePath(`/creator/live-commerce/${broadcastId}/products`);
  revalidatePath("/creator/live-commerce");
  return { success: true };
}
