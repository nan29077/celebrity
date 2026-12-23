import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { genId } from "./crypto";
import { isWebUrl } from "./input";
import { campaignPayouts } from "./queries";
import { audit } from "./services";
import type { AdCampaign, AiStorySettings, Database } from "./schema";

// AI스토리가 보낸 동화 제작 의뢰를 검수 대기 캠페인으로 등록한다. 관리자가 승인해야 크리에이터에게 공개된다.

const MAX_AGE_SECONDS = 300;

const text = (max: number) => z.string().trim().max(max);
const link = z.string().trim().max(2000).refine((v) => !v || isWebUrl(v), "http 또는 https 주소여야 합니다.").nullish();

export const storyRequest = z.object({
  request_id: text(100).min(1),
  title: text(120).optional(),
  child_name: text(40).min(1),
  child_age: z.number().int().min(0).max(19),
  child_photo_url: link,
  story_theme: text(200).min(1),
  story_note: text(4000).default(""),
  art_style: text(200).default(""),
  tone: text(200).default(""),
  page_count: z.number().int().min(1).max(200).default(12),
  target_age_range: text(40).default(""),
  key_characters: text(500).default(""),
  moral_lesson: text(500).nullish(),
  language: text(40).default("한국어"),
  requester_name: text(40).nullish(),
  style_requirements: text(2000).nullish(),
  reference_image_urls: z.array(z.string().trim().max(2000).refine(isWebUrl)).max(10).default([]),
  voice_label: text(40).nullish(),
  voice_file_name: text(200).nullish(),
  voice_file_url: link,
});

/** 의뢰를 받을 준비가 끝났는지 */
export function storyIntakeReady(settings?: AiStorySettings): settings is AiStorySettings {
  return !!settings?.enabled && settings.auto_import && !!settings.webhook_secret;
}

/** `시각.본문`을 시크릿으로 서명한 값과 비교한다. 5분이 지난 요청은 받지 않는다. */
export function validStorySignature(secret: string, timestamp: string | null, signature: string | null, body: string): boolean {
  if (!timestamp || !signature || !/^\d{10}$/.test(timestamp)) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > MAX_AGE_SECONDS) return false;
  const expected = createHmac("sha256", secret).update(`${timestamp}.${body}`).digest();
  const given = Buffer.from(signature, "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** 같은 의뢰 번호는 한 번만 등록한다. */
export function receiveStory(db: Database, input: z.infer<typeof storyRequest>): { campaign: AdCampaign; duplicate: boolean } {
  const { request_id, title, ...brief } = input;
  const saved = db.ad_campaigns.find((c) => c.story_brief?.source_request_id === request_id);
  if (saved) return { campaign: saved, duplicate: true };
  const now = new Date().toISOString();
  const campaign: AdCampaign = {
    id: genId(),
    advertiser_id: db.profiles.find((p) => p.role === "admin")!.id,
    title: title || `맞춤 동화 제작 - ${brief.story_theme}`.slice(0, 120),
    description: brief.story_note || brief.story_theme,
    campaign_type: "story_creation",
    platforms: [],
    category_id: null,
    video_required: false,
    uploaded_video_url: null,
    distribution_count: 0,
    video_production_count: 1,
    video_duration_tier: null,
    target_keywords: null,
    reference_links: null,
    start_date: null,
    end_date: null,
    total_cost: 0,
    point_spent: 0,
    unit_payouts: campaignPayouts(db, { platforms: [], video_duration_tier: null }),
    status: "admin_review",
    admin_memo: null,
    created_at: now,
    updated_at: now,
    approved_at: null,
    published_at: null,
    source_type: "ai_story",
    story_brief: { source: "ai_story", source_request_id: request_id, ...brief },
  };
  db.ad_campaigns.push(campaign);
  audit(db, { actorId: null, action: "ai_story_received", targetTable: "ad_campaigns", targetId: campaign.id, after: { request_id } });
  return { campaign, duplicate: false };
}
