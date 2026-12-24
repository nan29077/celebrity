"use server";

import { requirePartner } from "@/lib/auth";
import { tx } from "@/lib/db";
import { genId } from "@/lib/crypto";
import { displayName } from "@/lib/schema";
import type { LiveBroadcast, LiveBroadcastStatus } from "@/lib/schema";
import { cleanText } from "@/lib/input";
import { clearRoom } from "@/lib/live-room";
import { isSellable } from "@/lib/commerce";
import { audit } from "@/lib/services";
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
    products: [],
    broadcast_url: `/live/${id}`,
    created_at: now,
    updated_at: now,
  };

  tx((db) => {
    if (!db.live_broadcasts) db.live_broadcasts = [];
    broadcast.products = db.products.filter((p) => productIds.includes(p.id) && isSellable(p)).map((p) => p.id);
    db.live_broadcasts.push(broadcast);
  });

  revalidatePath("/creator/live-commerce");
  return { success: true, id, broadcast_url: `/live/${id}` };
}

/** 예정된 방송은 시작만, 진행 중인 방송은 종료만 할 수 있다. */
const NEXT_STATUS: Partial<Record<LiveBroadcastStatus, LiveBroadcastStatus>> = { scheduled: "live", live: "ended" };

export async function updateLiveBroadcastStatusAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const id = String(fd.get("id") ?? "");
  const status = fd.get("status");
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id && b.creator_id === user.id);
    if (!b || NEXT_STATUS[b.status] !== status) return;
    const now = new Date().toISOString();
    b.status = status as LiveBroadcastStatus;
    if (status === "live") b.started_at = now;
    else b.ended_at = now;
    b.updated_at = now;
  });
  revalidatePath("/creator/live-commerce");
  revalidatePath(`/live/${id}`);
  revalidatePath("/live-market");
}

/** 방송 중이거나 주문이 있는 방송은 거래 기록이 남아야 하므로 지울 수 없다. */
export async function deleteLiveBroadcastAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const id = String(fd.get("id") ?? "");
  const deleted = tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === id && b.creator_id === user.id);
    if (!b || b.status === "live" || db.product_orders.some((o) => o.broadcast_id === id)) return false;
    db.live_broadcasts = db.live_broadcasts.filter((x) => x !== b);
    audit(db, { actorId: user.id, action: "delete_live", targetTable: "live_broadcasts", targetId: id, before: { title: b.title } });
    return true;
  });
  if (deleted) clearRoom(id);
  revalidatePath("/creator/live-commerce");
  revalidatePath("/live-market");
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

export async function addProductToBroadcastAction(broadcastId: string, productId: string) {
  const user = await requirePartner();
  tx((db) => {
    const b = db.live_broadcasts?.find((b) => b.id === broadcastId && b.creator_id === user.id);
    const product = db.products.find((p) => p.id === productId);
    if (b && product && isSellable(product) && !b.products.includes(productId)) {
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
