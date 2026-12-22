"use server";

import { revalidatePath } from "next/cache";
import { tx } from "../db";
import { requirePartner } from "../auth";
import { genId } from "../crypto";
import { isWebUrl, wholeNumber } from "../input";
import { ALL_SOCIAL_PLATFORMS, type SocialPlatform } from "../schema";

const now = () => new Date().toISOString();

export async function addSocialAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const platform = String(fd.get("platform") || "youtube") as SocialPlatform;
  const accountName = String(fd.get("account_name") || "").trim().slice(0, 60);
  const channelUrl = String(fd.get("channel_url") || "").trim();
  const followerCount = wholeNumber(fd.get("follower_count"));
  if (!accountName || !isWebUrl(channelUrl) || !ALL_SOCIAL_PLATFORMS.includes(platform)) return;
  tx((db) => {
    db.social_accounts.push({
      id: genId(),
      creator_id: user.id,
      platform,
      account_name: accountName,
      channel_url: channelUrl,
      follower_count: followerCount,
      verified_status: "unverified",
      created_at: now(),
      updated_at: now(),
    });
  });
  revalidatePath("/creator/social");
  revalidatePath("/creator/community");
}

export async function deleteSocialAction(fd: FormData): Promise<void> {
  const user = await requirePartner();
  const id = String(fd.get("id") || "");
  tx((db) => {
    db.social_accounts = db.social_accounts.filter(
      (s) => !(s.id === id && s.creator_id === user.id)
    );
  });
  revalidatePath("/creator/social");
  revalidatePath("/creator/community");
}
