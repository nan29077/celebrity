"use client";

import { canCancel, canSubmitWork } from "@/lib/participation-rules";
import { copyText } from "@/lib/clipboard";
import { isWebUrl } from "@/lib/input";
import { cancelParticipationAction, toggleCampaignWishAction } from "@/lib/actions/campaign-actions";
import { refreshAlerts } from "@/lib/alert-event";
import { formatStamp } from "@/lib/date";
import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import type { AdCampaign, CampaignParticipation, CampaignComment, CampaignDirectMessage } from "@/lib/schema";
import { formatKRW } from "@/lib/money";
import { CAMPAIGN_TYPE_LABELS } from "@/lib/labels";
import { PLATFORM_LABELS } from "@/lib/schema";
import { CampaignComments } from "@/components/campaigns/campaign-comments";
import { DirectMessageThread } from "@/components/campaigns/direct-message-thread";
import { ParticipationCommentThread } from "@/components/campaigns/participation-comment-thread";
import {
  IconMessageSquare as MessageSquare,
  IconCheck as Check,
  IconPartyPopper as PartyPopper,
  IconXCircle as XCircle,
} from "@/components/icons";

// ─── 타입 ──────────────────────────────────────────────────────────────────

interface Props {
  campaigns: AdCampaign[];
  myParticipations: CampaignParticipation[];
  initialComments: Record<string, CampaignComment[]>;
  initialDirectMessages: Record<string, CampaignDirectMessage[]>;
  participationCounts: Record<string, number>;
  /** 찜한 캠페인 id */
  wishes: string[];
  initialTab?: string;
  userId: string;
  userName: string;
  /** 캠페인별 건당 예상 수익 (정책설정의 크리에이터 지급액 기준) */
  expectedRewards?: Record<string, { deploy: number; video: number }>;
  /** 캠페인별 배포 영상 풀 정보 (순차 게이트 + 분배/소진) */
  distributionInfo?: Record<string, { pool: boolean; unlocked: boolean; remaining: number; total: number }>;
  /** 내 배포 참여에 분배된 영상 (participation_id -> 영상) */
  myAssignedVideos?: Record<string, { id: string; url: string | null; file_data: string | null; file_name: string | null; status: string }>;
}

type Tab = "available" | "wish" | "my";
const OPEN = ["recruiting", "published", "in_progress", "active"];
type ParticipationType = "deploy" | "video_production";

/** available 탭에서 사용하는 가상 엔트리 */
interface AvailableEntry {
  campaign: AdCampaign;
  participationType: ParticipationType;
}

// ─── 상수 ──────────────────────────────────────────────────────────────────

const STEPS = ["참여 신청", "영상 제출", "영상 승인", "배포 완료"] as const;

function participationStep(status: CampaignParticipation["status"]): number {
  switch (status) {
    case "applied": return 0;
    case "accepted": return 0;
    case "video_submitted": return 1;
    case "video_approved": return 2;
    case "video_rejected": return 1;
    case "deploy_submitted": return 2;
    case "deploy_approved":
    case "completed": return 3;
    case "deploy_rejected": return 2;
    default: return 0;
  }
}

function statusLabel(status: CampaignParticipation["status"]): string {
  const map: Record<string, string> = {
    applied: "참여 신청 완료",
    accepted: "선발 완료",
    video_submitted: "영상 제출됨 (검토 중)",
    video_approved: "영상 승인됨",
    video_rejected: "영상 반려",
    deploy_submitted: "배포 승인 요청 중",
    deploy_approved: "배포 승인됨",
    deploy_rejected: "배포 반려",
    completed: "완료",
    cancelled: "참여 취소",
  };
  return map[status] ?? status;
}

function statusGuidance(p: CampaignParticipation): string {
  switch (p.status) {
    case "applied": return "운영팀 선발 심사 중입니다";
    case "accepted": return "선발 완료! 아래 버튼으로 작업물을 제출해주세요";
    case "video_submitted":
    case "deploy_submitted": return "제출 완료. 운영팀 검토 중입니다";
    case "video_approved": return "영상 승인 완료! 제작비 정산을 기다려 주세요";
    case "deploy_approved": return "승인 완료! 수익이 지급됩니다";
    case "video_rejected":
    case "deploy_rejected": return canSubmitWork(p) ? "반려되었습니다. 수정해서 다시 제출해 주세요" : "이번 캠페인에는 선발되지 않았습니다";
    case "cancelled": return p.rejection_reason ?? "참여가 취소되었습니다.";
    case "completed": return "완료! 수익이 지갑에 적립되었습니다";
    default: return "";
  }
}

/** 결과물을 내야 하는 동안에만 제출 기한을 보여준다. */
function dueText(p: CampaignParticipation): string {
  return p.due_at && canSubmitWork(p) ? `제출 기한 ${formatStamp(p.due_at)}. 지나면 참여가 자동으로 취소됩니다.` : "";
}

function CancelParticipationButton({ onConfirm, disabled }: { onConfirm: () => void; disabled: boolean }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" onClick={() => setAsking(true)} className="mt-2 min-h-11 text-sm font-semibold text-gray-500 underline">
        참여 취소
      </button>
    );
  }
  return (
    <div className="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      <span className="flex-1">참여를 취소할까요? 배정된 영상은 다른 크리에이터에게 넘어갑니다.</span>
      <button type="button" onClick={onConfirm} disabled={disabled} className="min-h-11 rounded-full bg-red-600 px-4 font-semibold text-white disabled:opacity-50">취소하기</button>
      <button type="button" onClick={() => setAsking(false)} className="min-h-11 rounded-full border border-gray-300 bg-white px-4 font-semibold text-gray-700">계속 참여</button>
    </div>
  );
}

function participationTypeLabel(type: ParticipationType): string {
  return type === "deploy" ? "배포 참여" : "영상제작 참여";
}

function participationTypeBadge(type: ParticipationType) {
  if (type === "deploy") {
    return (
      <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
        배포 참여
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-purple-100 px-2.5 py-0.5 text-xs font-semibold text-purple-700">
      영상제작 참여
    </span>
  );
}

/** 동화제작(story_creation) 캠페인이면 동화 라벨, 아니면 기본 참여유형 라벨 */
function slotLabel(isStory: boolean, type: ParticipationType): string {
  return isStory ? "동화 제작 참여" : participationTypeLabel(type);
}
function slotBadge(isStory: boolean, type: ParticipationType) {
  if (isStory) {
    return (
      <span className="inline-flex items-center rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
        동화 제작
      </span>
    );
  }
  return participationTypeBadge(type);
}

// ─── 소스 타입 뱃지 ────────────────────────────────────────────────────────

function SourceBadge({ sourceType }: { sourceType?: string }) {
  if (sourceType === "ai_story") {
    return (
      <span className="inline-flex items-center rounded-full bg-pink-100 px-2.5 py-0.5 text-xs font-semibold text-pink-700">
        AI스토리 의뢰
      </span>
    );
  }
  if (sourceType === "studio") {
    return (
      <span className="inline-flex items-center rounded-full bg-accent-100 px-2.5 py-0.5 text-xs font-semibold text-accent-800">
        셀러 스튜디오 의뢰
      </span>
    );
  }
  return (
    <span className="inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
      브랜드 캠페인
    </span>
  );
}

// ─── 캠페인 상세 라벨 맵 ─────────────────────────────────────────────────────

const DURATION_LABELS: Record<string, string> = {
  "15s": "15초 이하", "30s": "30초 이하", "60s": "60초 이하", "90s": "90초 이하", custom: "직접 입력",
};
const FOLLOWER_LABELS: Record<string, string> = {
  none: "상관없음", "10k": "1만+", "50k": "5만+", "100k": "10만+", "500k": "50만+", "1m": "100만+",
};
const GENDER_LABELS: Record<string, string> = { all: "전체", female: "여성", male: "남성" };
const AGE_LABELS: Record<string, string> = { all: "전체", teens: "10대", "20s": "20대", "30s": "30대", "40plus": "40대+" };

/** 라벨-값 한 줄 (값 없으면 렌더 안 함) */
function DetailRow({ label, value }: { label: string; value?: React.ReactNode }) {
  if (value == null || value === "") return null;
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:gap-3">
      <span className="shrink-0 text-gray-500 sm:w-28">{label}</span>
      <span className="font-medium text-gray-800 break-words">{value}</span>
    </div>
  );
}

// ─── 스텝퍼 ────────────────────────────────────────────────────────────────

function Stepper({ currentStep, rejected }: { currentStep: number; rejected?: boolean }) {
  return (
    <div className="flex items-center gap-0 w-full mt-3">
      {STEPS.map((label, i) => {
        const done = i < currentStep;
        const active = i === currentStep;
        const isLast = i === STEPS.length - 1;
        const stepRejected = rejected && active;
        return (
          <div key={label} className="relative flex min-w-0 flex-1 items-center">
            <div className="flex flex-col items-center flex-1">
              <div
                className={[
                  "h-7 w-7 rounded-full border-2 flex items-center justify-center text-xs font-bold",
                  done ? "bg-accent-600 border-accent-500 text-white" :
                  stepRejected ? "bg-red-500 border-red-500 text-white" :
                  active ? "bg-white border-accent-500 text-accent-600" :
                  "bg-white border-gray-300 text-gray-500",
                ].join(" ")}
              >
                {done ? <Check size={13} strokeWidth={2.5} /> : i + 1}
              </div>
              <span className={[
                "mt-1 whitespace-nowrap text-[11px] text-center leading-tight",
                done ? "text-accent-600 font-semibold" :
                stepRejected ? "text-red-600 font-semibold" :
                active ? "text-accent-600 font-semibold" :
                "text-gray-500",
              ].join(" ")}>
                {label}
              </span>
            </div>
            {!isLast && (
              <div className={["absolute left-[calc(50%+18px)] top-[13px] h-0.5 w-[calc(100%-36px)]", done ? "bg-accent-600" : "bg-gray-200"].join(" ")} />
            )}
          </div>
        );
      })}
    </div>
  );
}

// ─── 메인 컴포넌트 ─────────────────────────────────────────────────────────

export function CreatorCampaignsUI({
  campaigns,
  myParticipations,
  initialComments,
  initialDirectMessages,
  participationCounts,
  wishes,
  initialTab,
  userId,
  userName,
  expectedRewards = {},
  distributionInfo = {},
  myAssignedVideos = {},
}: Props) {
  // 건당 예상 수익 (정책설정 크리에이터 지급액). 미설정 캠페인은 0 표시.
  const rewardFor = (campaignId: string, ptype: ParticipationType): number => {
    const r = expectedRewards[campaignId];
    if (!r) return 0;
    return ptype === "video_production" ? r.video : r.deploy;
  };
  const startTab: Tab = initialTab === "my" || initialTab === "wish" ? initialTab : "available";
  const [tab, setTab] = useState<Tab>(startTab);
  useEffect(() => setTab(startTab), [startTab]);
  const [wished, setWished] = useState(() => new Set(wishes));
  const [readChats, setReadChats] = useState<string[]>([]);
  const [selectedEntry, setSelectedEntry] = useState<{ campaignId: string; participationType: ParticipationType } | null>(null);
  const [participations, setParticipations] = useState(myParticipations);
  const directMessages = initialDirectMessages;
  const [videoUrl, setVideoUrl] = useState("");
  const [videoNote, setVideoNote] = useState("");
  const [videoFile, setVideoFile] = useState<{ data: string; name: string; type: string } | null>(null);
  const [deployLink, setDeployLink] = useState("");
  const [deployNote, setDeployNote] = useState("");
  const [assignedVideos, setAssignedVideos] = useState(myAssignedVideos);
  const [isPending, startTransition] = useTransition();
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  function toggleWish(id: string) {
    const on = !wished.has(id);
    const set = (value: boolean) => setWished((prev) => {
      const next = new Set(prev);
      if (value) next.add(id); else next.delete(id);
      return next;
    });
    set(on);
    startTransition(async () => {
      const saved = await toggleCampaignWishAction(id).catch(() => null);
      if (saved === null || saved !== on) {
        set(saved ?? !on);
        showToast(saved === null ? "찜하지 못했습니다. 다시 시도해 주세요." : "모집 중인 캠페인만 찜할 수 있습니다.");
      } else showToast(on ? "캠페인을 찜했습니다." : "찜을 해제했습니다.");
    });
  }

  function wishButton(id: string) {
    const on = wished.has(id);
    return (
      <button type="button" aria-pressed={on} aria-label={on ? "찜 해제" : "찜하기"} title={on ? "찜 해제" : "찜하기"} onClick={() => toggleWish(id)}
        className="relative z-20 grid h-11 w-11 shrink-0 place-items-center rounded-full border border-gray-200 bg-white text-accent-600 hover:bg-accent-50">
        <Heart size={19} fill={on ? "currentColor" : "none"} />
      </button>
    );
  }

  const unreadOf = (id: string) => readChats.includes(id) ? 0
    : (directMessages[id] ?? []).filter((m) => !m.read && m.from_role !== "creator").length;

  // ─── 가상 available 엔트리 계산 ─────────────────────────────────────────

  const availableEntries: AvailableEntry[] = [];
  for (const c of campaigns) {
    if (!OPEN.includes(c.status)) continue;

    // 배포 참여 슬롯
    if ((c.distribution_count ?? 0) > 0) {
      const alreadyDeploy = participations.some(
        (p) =>
          p.campaign_id === c.id &&
          p.status !== "cancelled" &&
          (p.participation_type === "deploy" || p.participation_type == null)
      );
      // 영상 풀 모델: 순차 게이트 미해제 또는 영상 소진 시 배포 카드 숨김
      const dist = distributionInfo[c.id];
      const poolBlocked = dist?.pool && (!dist.unlocked || dist.remaining <= 0);
      if (!alreadyDeploy && !poolBlocked) availableEntries.push({ campaign: c, participationType: "deploy" });
    }

    // 영상제작 참여 슬롯
    if ((c.video_production_count ?? 0) > 0) {
      const alreadyVideo = participations.some(
        (p) => p.campaign_id === c.id && p.status !== "cancelled" && p.participation_type === "video_production"
      );
      if (!alreadyVideo) availableEntries.push({ campaign: c, participationType: "video_production" });
    }
  }

  // ─── 내 참여 아이템 ─────────────────────────────────────────────────────

  const myParticipationItems = participations
    .map((p) => ({ participation: p, campaign: campaigns.find((c) => c.id === p.campaign_id) }))
    .filter((item): item is { participation: CampaignParticipation; campaign: AdCampaign } => item.campaign != null)
    // 지금 할 일이 있는 참여를 먼저, 그다음 최근에 신청한 순서로 보여 준다.
    .sort((a, b) => Number(canSubmitWork(b.participation)) - Number(canSubmitWork(a.participation))
      || b.participation.applied_at.localeCompare(a.participation.applied_at));

  // 찜했지만 지금은 신청할 수 없는 캠페인도 이유와 함께 남겨 둔다.
  const wishEntries = availableEntries.filter((e) => wished.has(e.campaign.id));
  const wishClosed = campaigns.filter((c) => wished.has(c.id) && !wishEntries.some((e) => e.campaign.id === c.id));
  const wishCount = campaigns.filter((c) => wished.has(c.id)).length;

  // ─── 현재 선택된 캠페인 / 참여 ──────────────────────────────────────────

  const selectedCampaign = selectedEntry ? campaigns.find((c) => c.id === selectedEntry.campaignId) ?? null : null;
  const selectedParticipation = selectedEntry
    ? participations.find(
        (p) =>
          p.campaign_id === selectedEntry.campaignId &&
          p.status !== "cancelled" &&
          (p.participation_type === selectedEntry.participationType ||
            (p.participation_type == null && selectedEntry.participationType === "deploy"))
      )
    : undefined;

  // ─── 액션 ──────────────────────────────────────────────────────────────

  async function handleJoin(campaignId: string, participationType: ParticipationType) {
    startTransition(async () => {
      const res = await fetch(`/api/creator/campaigns/${campaignId}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creator_id: userId, participation_type: participationType }),
      }).catch(() => null);
      if (res?.ok) {
        const p = await res.json();
        setParticipations((prev) => [...prev, p]);
        refreshAlerts();
        // 배포(풀): 분배받은 영상을 즉시 클라이언트 상태에 반영
        if (p.assigned_video) {
          const v = p.assigned_video;
          setAssignedVideos((prev) => ({
            ...prev,
            [p.id]: { id: v.id, url: v.video_url, file_data: v.file_data, file_name: v.file_name, status: v.status },
          }));
          showToast("배포 영상이 분배되었습니다! 영상을 퍼가 배포를 진행하세요.");
        } else {
          showToast(`${participationTypeLabel(participationType)} 신청했습니다!`);
        }
      } else {
        const err = await res?.json().catch(() => null);
        showToast(err?.error ?? "처리하지 못했습니다. 다시 시도해 주세요.");
      }
    });
  }

  async function handleVideoSubmit(campaignId: string) {
    if (!videoUrl.trim()) { showToast("영상 URL을 입력해주세요"); return; }
    startTransition(async () => {
      const res = await fetch(`/api/creator/campaigns/${campaignId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          creator_id: userId,
          type: "video",
          video_url: videoUrl,
          note: videoNote,
          ...(videoFile ? { video_file_data: videoFile.data, video_file_name: videoFile.name, video_file_type: videoFile.type } : {}),
        }),
      }).catch(() => null);
      if (res?.ok) {
        const p = await res.json();
        setParticipations((prev) => prev.map((x) => x.id === p.id ? p : x));
        setVideoUrl(""); setVideoNote(""); setVideoFile(null);
        refreshAlerts();
        showToast("영상을 제출했습니다!");
      } else {
        const err = await res?.json().catch(() => null);
        showToast(err?.error ?? "처리하지 못했습니다. 다시 시도해 주세요.");
      }
    });
  }

  async function handleDeploySubmit(campaignId: string) {
    startTransition(async () => {
      const res = await fetch(`/api/creator/campaigns/${campaignId}/submit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creator_id: userId, type: "deploy", deploy_link: deployLink, note: deployNote }),
      }).catch(() => null);
      if (res?.ok) {
        const p = await res.json();
        setParticipations((prev) => prev.map((x) => x.id === p.id ? p : x));
        setDeployLink(""); setDeployNote("");
        refreshAlerts();
        showToast("배포 승인을 요청했습니다!");
      } else {
        const err = await res?.json().catch(() => null);
        showToast(err?.error ?? "처리하지 못했습니다. 다시 시도해 주세요.");
      }
    });
  }

  const isFull = (c: AdCampaign) => !!c.participation_limit && (participationCounts[c.id] ?? 0) >= c.participation_limit;

  // ─── 캠페인 카드 (available 탭) ──────────────────────────────────────────

  function AvailableCampaignCard({ entry }: { entry: AvailableEntry }) {
    const { campaign: c, participationType } = entry;
    const currentCount = participationCounts[c.id] ?? 0;
    const limit = c.participation_limit;
    const full = isFull(c);

    return (
      <div
        className="ws-card relative border border-gray-200 bg-white p-5 transition hover:border-accent-300"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <SourceBadge sourceType={c.source_type} />
              {slotBadge(c.campaign_type === "story_creation", participationType)}
              {full && (
                <span className="inline-flex items-center rounded-full bg-gray-700 px-2.5 py-0.5 text-xs font-bold text-white">
                  참여마감
                </span>
              )}
            </div>
            <h3 className="mb-1 line-clamp-2 text-base font-bold text-gray-900">{c.title}</h3>
            <p className="mt-0.5 text-sm text-gray-500 line-clamp-2">{c.description}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-500">
              <span>{CAMPAIGN_TYPE_LABELS[c.campaign_type]}</span>
              <span>·</span>
              <span>{c.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")}</span>
              {participationType === "deploy" && c.distribution_count > 0 && (
                <><span>·</span><span>배포 {c.distribution_count}건</span></>
              )}
              {participationType === "video_production" && (c.video_production_count ?? 0) > 0 && (
                <><span>·</span><span>영상제작 {c.video_production_count}건</span></>
              )}
            </div>
            {limit != null && (
              <div className="mt-3">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-semibold text-gray-600">참여가능 인원 <span className="text-accent-600">{limit}명</span></span>
                  <span className="text-xs text-gray-500">현재 <span className="font-semibold text-gray-800">{currentCount}</span>명 참여</span>
                </div>
                <div className="w-full rounded-full bg-gray-100 h-2.5 overflow-hidden">
                  <div
                    className={[
                      "h-2.5 rounded-full transition-all",
                      full ? "bg-gray-500" : "bg-gradient-to-r from-rose-500 to-accent-600",
                    ].join(" ")}
                    style={{ width: `${Math.min(100, Math.round((currentCount / limit) * 100))}%` }}
                  />
                </div>
                <div className="mt-0.5 text-right text-xs text-gray-500">
                  {full ? "마감" : `${limit - currentCount}명 남음`}
                </div>
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:block sm:text-right">
            <div className="text-xs text-gray-500">건당 예상 수익</div>
            <div className="text-sm font-bold text-accent-600">
              {formatKRW(rewardFor(c.id, participationType))}
            </div>
          </div>
        </div>
        <div className="mt-4 flex gap-2 sm:justify-end">
          {wishButton(c.id)}
          <button
            type="button"
            aria-haspopup="dialog"
            onClick={() => setSelectedEntry({ campaignId: c.id, participationType })}
            className="min-h-11 rounded-full border border-gray-200 px-4 text-sm font-semibold text-gray-700 after:absolute after:inset-0 after:rounded-2xl hover:bg-accent-50 max-sm:flex-1"
          >
            상세 보기
          </button>
          {full ? (
            <span className="rounded-xl bg-gray-200 px-4 py-1.5 text-sm font-semibold text-gray-500 cursor-not-allowed">
              참여마감
            </span>
          ) : (
            <button
              onClick={() => handleJoin(c.id, participationType)}
              disabled={isPending}
              className="brand-primary relative min-h-11 px-4 text-sm font-semibold disabled:opacity-50 max-sm:flex-1"
            >
              {slotLabel(c.campaign_type === "story_creation", participationType)} 신청
            </button>
          )}
        </div>
      </div>
    );
  }

  // ─── 내 참여 카드 (my 탭) ────────────────────────────────────────────────

  function MyParticipationCard({ participation, campaign: c }: { participation: CampaignParticipation; campaign: AdCampaign }) {
    const ptype = participation.participation_type ?? "deploy";
    const step = participationStep(participation.status);
    const isRejected = participation.status === "video_rejected" || participation.status === "deploy_rejected";

    const unreadDMs = unreadOf(participation.id);

    return (
      <div
        className="ws-card relative border border-gray-200 bg-white p-5 transition hover:border-accent-300"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-1">
              <SourceBadge sourceType={c.source_type} />
              {slotBadge(c.campaign_type === "story_creation", ptype)}
              {isRejected && (
                <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                  <XCircle size={11} strokeWidth={2} /> 반려됨
                </span>
              )}
              {canSubmitWork(participation) && (
                <span className="inline-flex rounded-full bg-yellow-50 px-2.5 py-0.5 text-xs font-bold text-yellow-800">제출 필요</span>
              )}
              {unreadDMs > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full bg-accent-600 px-2.5 py-0.5 text-xs font-bold text-white">
                  <MessageSquare size={11} /> 새 메시지 {unreadDMs}
                </span>
              )}
            </div>
            <h3 className="mb-1 line-clamp-2 text-base font-bold text-gray-900">{c.title}</h3>
            <p className="mt-0.5 text-sm text-gray-500 line-clamp-2">{c.description}</p>
            <div className="mt-2 flex flex-wrap gap-2 text-xs text-gray-500">
              <span>{CAMPAIGN_TYPE_LABELS[c.campaign_type]}</span>
              <span>·</span>
              <span>{c.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")}</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:block sm:text-right">
            <div className="text-xs text-gray-500">건당 예상 수익</div>
            <div className="text-sm font-bold text-accent-600">
              {formatKRW(rewardFor(c.id, ptype))}
            </div>
          </div>
        </div>
        <button
          type="button"
          aria-haspopup="dialog"
          aria-label={c.title + " 상세 보기"}
          onClick={() => setSelectedEntry({ campaignId: c.id, participationType: ptype })}
          className="absolute inset-0 z-10 rounded-2xl"
        />
        {participation.status !== "cancelled" && <Stepper currentStep={step} rejected={isRejected} />}
        {statusGuidance(participation) && (
          <div className={[
            "mt-2 rounded-lg px-3 py-1.5 text-xs font-medium",
            isRejected ? "bg-red-50 text-red-700" : "bg-accent-50 text-accent-700",
          ].join(" ")}>
            {statusGuidance(participation)}
            {isRejected && participation.rejection_reason && <span className="mt-0.5 block font-semibold">사유: {participation.rejection_reason}</span>}
            {dueText(participation) && <span className="mt-0.5 block font-semibold">{dueText(participation)}</span>}
          </div>
        )}
      </div>
    );
  }

  // ─── 상세 모달 ───────────────────────────────────────────────────────────

  const notification = toast && (
    <div role="status" className="fixed top-4 left-1/2 z-[100] w-max max-w-[90vw] -translate-x-1/2 rounded-xl bg-gray-900 px-5 py-2.5 text-sm font-semibold text-white shadow-lg">
      {toast}
    </div>
  );

  // 입력이나 메시지 갱신 중에도 같은 대화상자와 포커스를 유지한다.
  function renderModal() {
    if (!selectedCampaign || !selectedEntry) return null;
    const c = selectedCampaign;
    const participation = selectedParticipation;
    const ptype = selectedEntry.participationType;
    const step = participation ? participationStep(participation.status) : -1;
    const isRejected = participation && (
      participation.status === "video_rejected" || participation.status === "deploy_rejected"
    );
    const myDMs = participation ? (directMessages[participation.id] ?? []) : [];

    let kpiGoals: string[] = [];
    try { if (c.kpi_goals) kpiGoals = JSON.parse(c.kpi_goals); } catch { /* ignore */ }
    const brandSafety = [
      c.brand_no_competitor && "경쟁사 언급 금지",
      c.brand_no_adult && "성인 콘텐츠 금지",
      c.brand_no_violence && "폭력적 콘텐츠 금지",
      c.brand_no_politics && "정치적 콘텐츠 금지",
    ].filter(Boolean).join(", ");

    return (
      <Dialog
        padded={false}
        label={c.title}
        onClose={() => setSelectedEntry(null)}
        title={<>
          <div className="mb-1 flex flex-wrap items-center gap-2">
            <SourceBadge sourceType={c.source_type} />
            {slotBadge(c.campaign_type === "story_creation", ptype)}
          </div>
          <h2 className="line-clamp-2">{c.title}</h2>
        </>}
      >
        {notification}
        <div className="space-y-5 p-4 sm:px-6">
          <div className="rounded-xl bg-gray-50 p-4 space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">건당 예상 수익</span>
              <span className="font-semibold text-accent-600">
                {formatKRW(rewardFor(c.id, ptype))}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">유형</span>
              <span className="font-medium text-gray-800">{CAMPAIGN_TYPE_LABELS[c.campaign_type]}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">플랫폼</span>
              <span className="font-medium text-gray-800">{c.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")}</span>
            </div>
            {ptype === "deploy" && c.distribution_count > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">배포 건수</span>
                <span className="font-medium text-gray-800">{c.distribution_count}건</span>
              </div>
            )}
            {ptype === "video_production" && (c.video_production_count ?? 0) > 0 && (
              <div className="flex justify-between">
                <span className="text-gray-500">영상제작 건수</span>
                <span className="font-medium text-gray-800">{c.video_production_count}건</span>
              </div>
            )}
            {c.participation_limit && (
              <div className="flex justify-between">
                <span className="text-gray-500">참여 제한</span>
                <span className="font-medium text-gray-800">최대 {c.participation_limit}명</span>
              </div>
            )}
          </div>

          {/* 동화 제작 프롬프트 (AI스토리) — 참여 전/후 모두 표시 */}
          {c.story_brief && (
            <div className="rounded-xl border-2 border-pink-200 bg-pink-50/50">
              <div className="flex items-center gap-2 border-b border-pink-100 px-4 py-2.5">
                <span className="text-sm font-bold text-pink-700">동화 제작 프롬프트</span>
                <span className="rounded-full bg-pink-100 px-2 py-0.5 text-[10px] font-bold text-pink-600">AI스토리</span>
              </div>
              <div className="space-y-1.5 px-4 py-3 text-sm">
                <DetailRow label="주인공(아이)" value={`${c.story_brief.child_name} · 만 ${c.story_brief.child_age}세`} />
                <DetailRow label="대상 연령" value={c.story_brief.target_age_range} />
                <DetailRow label="동화 테마" value={c.story_brief.story_theme} />
                <DetailRow label="줄거리/요청" value={c.story_brief.story_note} />
                <DetailRow label="그림 스타일" value={c.story_brief.art_style} />
                <DetailRow label="톤/분위기" value={c.story_brief.tone} />
                <DetailRow label="페이지 수" value={c.story_brief.page_count ? `${c.story_brief.page_count}장` : undefined} />
                <DetailRow label="등장 캐릭터" value={c.story_brief.key_characters} />
                <DetailRow label="교훈/메시지" value={c.story_brief.moral_lesson} />
                <DetailRow label="언어" value={c.story_brief.language} />
                <DetailRow label="스타일 요구사항" value={c.story_brief.style_requirements} />
                <DetailRow label="의뢰자" value={c.story_brief.requester_name} />
                <DetailRow label="목소리(내레이션)" value={c.story_brief.voice_label} />
                <DetailRow
                  label="목소리 파일"
                  value={c.story_brief.voice_file_url
                    ? <a href={c.story_brief.voice_file_url} target="_blank" rel="noreferrer" className="text-accent-600 underline break-all">{c.story_brief.voice_file_name ?? "목소리 파일 듣기/다운로드"}</a>
                    : undefined}
                />
                <DetailRow
                  label="아이 사진"
                  value={c.story_brief.child_photo_url ? <a href={c.story_brief.child_photo_url} target="_blank" rel="noreferrer" className="text-accent-600 underline break-all">사진 보기</a> : undefined}
                />
                {(c.story_brief.reference_image_urls?.length ?? 0) > 0 && (
                  <DetailRow
                    label="참고 이미지"
                    value={c.story_brief.reference_image_urls!.map((u, i) => (
                      <a key={i} href={u} target="_blank" rel="noreferrer" className="mr-2 text-accent-600 underline break-all">이미지{i + 1}</a>
                    ))}
                  />
                )}
                {c.story_brief.voice_file_url && (
                  <audio controls src={c.story_brief.voice_file_url} className="mt-2 w-full">
                    브라우저가 오디오를 지원하지 않습니다.
                  </audio>
                )}
                {!c.story_brief.requester_name && (
                  <p className="text-xs text-gray-600">의뢰자 이름과 아이 사진, 목소리 파일은 개인정보라서 제작자로 선발된 뒤에 볼 수 있습니다.</p>
                )}
                <div className="mt-1 text-[11px] text-pink-600/80">※ 위 동화 제작 프롬프트(스타일·내용·목소리 파일 등)를 참고하여 참여 및 제작을 진행하세요. (AI스토리 연동 예정)</div>
              </div>
            </div>
          )}

          {/* 운영팀 등록 캠페인 상세 — 영상 제작·배포에 필요한 모든 정보 */}
          <div className="rounded-xl border border-gray-200">
            <div className="border-b border-gray-100 px-4 py-2.5 text-sm font-bold text-gray-800">
              브랜드 캠페인 상세 정보
            </div>
            <div className="space-y-4 px-4 py-3 text-sm">
              <div className="space-y-1.5">
                <DetailRow label="브랜드명" value={c.brand_name} />
                <DetailRow label="업종" value={c.industry} />
                <DetailRow
                  label="웹사이트"
                  value={c.website_url ? <a href={c.website_url} target="_blank" rel="noreferrer" className="text-accent-600 underline break-all">{c.website_url}</a> : undefined}
                />
                <DetailRow label="캠페인 제목" value={c.title} />
                <DetailRow label="유형" value={CAMPAIGN_TYPE_LABELS[c.campaign_type]} />
                <DetailRow label="플랫폼" value={c.platforms.map((p) => PLATFORM_LABELS[p]).join(", ")} />
                <DetailRow label="영상 길이" value={c.video_duration_tier ? (DURATION_LABELS[c.video_duration_tier] ?? c.video_duration_tier) : undefined} />
                <DetailRow label="배포 건수" value={c.distribution_count > 0 ? `${c.distribution_count}건` : undefined} />
                <DetailRow label="영상제작 건수" value={(c.video_production_count ?? 0) > 0 ? `${c.video_production_count}건` : undefined} />
                <DetailRow label="시작 희망일" value={c.start_date?.slice(0, 10)} />
                <DetailRow label="종료 희망일" value={c.end_date?.slice(0, 10)} />
                <DetailRow label="타겟 키워드" value={c.target_keywords} />
                <DetailRow
                  label="참고 링크"
                  value={c.reference_links ? <a href={c.reference_links} target="_blank" rel="noreferrer" className="text-accent-600 underline break-all">{c.reference_links}</a> : undefined}
                />
              </div>

              {c.description && (
                <div>
                  <div className="mb-1 text-gray-500">캠페인 설명</div>
                  <p className="whitespace-pre-wrap leading-relaxed text-gray-700">{c.description}</p>
                </div>
              )}

              {c.uploaded_video_url && (
                <DetailRow
                  label="배포할 영상"
                  value={<a href={c.uploaded_video_url} target="_blank" rel="noreferrer" className="text-accent-600 underline break-all">{c.uploaded_video_url}</a>}
                />
              )}

              {c.attachment_file_data && (
                <div>
                  <div className="mb-1 text-gray-500">첨부파일</div>
                  <a
                    href={c.attachment_file_data}
                    download={c.attachment_file_name ?? "attachment"}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gray-100 px-3 py-1.5 text-xs font-semibold text-gray-700 hover:bg-gray-200"
                  >
                    ⬇ {c.attachment_file_name ?? "첨부파일 다운로드"}
                  </a>
                </div>
              )}

              {(c.brief_product_name || c.brief_product_detail || c.brief_tone || c.brief_style ||
                c.brief_target_audience || c.brief_key_messages || c.brief_avoid || c.brief_hashtags ||
                c.brief_youtube_category || c.brief_instagram_category || c.brief_tiktok_category || c.brief_facebook_category) && (
                <div className="space-y-1.5 rounded-xl bg-purple-50 p-3">
                  <div className="text-xs font-bold text-purple-700">영상 제작 브리프</div>
                  <DetailRow label="제품/서비스명" value={c.brief_product_name} />
                  <DetailRow label="상세 설명" value={c.brief_product_detail} />
                  <DetailRow label="톤앤매너" value={c.brief_tone} />
                  <DetailRow label="영상 스타일" value={c.brief_style} />
                  <DetailRow label="타겟 소비자층" value={c.brief_target_audience} />
                  <DetailRow label="핵심 메시지" value={c.brief_key_messages} />
                  <DetailRow label="금지 사항" value={c.brief_avoid ? <span className="text-red-600">{c.brief_avoid}</span> : undefined} />
                  <DetailRow label="해시태그" value={c.brief_hashtags} />
                  <DetailRow label="YouTube 카테고리" value={c.brief_youtube_category} />
                  <DetailRow label="Instagram 카테고리" value={c.brief_instagram_category} />
                  <DetailRow label="TikTok 카테고리" value={c.brief_tiktok_category} />
                  <DetailRow label="Facebook 카테고리" value={c.brief_facebook_category} />
                </div>
              )}

              {(c.creator_min_followers || c.creator_gender || c.creator_age_group || c.creator_requirements) && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-gray-600">크리에이터 자격</div>
                  <DetailRow label="최소 팔로워" value={c.creator_min_followers ? (FOLLOWER_LABELS[c.creator_min_followers] ?? c.creator_min_followers) : undefined} />
                  <DetailRow label="선호 성별" value={c.creator_gender ? (GENDER_LABELS[c.creator_gender] ?? c.creator_gender) : undefined} />
                  <DetailRow label="선호 연령대" value={c.creator_age_group ? (AGE_LABELS[c.creator_age_group] ?? c.creator_age_group) : undefined} />
                  <DetailRow label="추가 요구사항" value={c.creator_requirements} />
                </div>
              )}

              {(c.utm_link || c.promo_code || kpiGoals.length > 0) && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-gray-600">성과 추적 요청</div>
                  <DetailRow label="UTM 링크" value={c.utm_link} />
                  <DetailRow label="할인 코드" value={c.promo_code} />
                  <DetailRow label="목표 KPI" value={kpiGoals.length > 0 ? kpiGoals.join(", ") : undefined} />
                </div>
              )}

              {(c.brand_forbidden_words || brandSafety) && (
                <div className="space-y-1.5">
                  <div className="text-xs font-bold text-gray-600">브랜드 세이프티</div>
                  <DetailRow label="금지 단어" value={c.brand_forbidden_words} />
                  <DetailRow label="제한 사항" value={brandSafety || undefined} />
                </div>
              )}
            </div>
          </div>

          {participation && (
            <div>
              <div className="text-sm font-semibold text-gray-700 mb-1">내 진행 상황</div>
              <div className={[
                "rounded-xl border px-4 py-2 text-sm font-medium",
                isRejected ? "border-red-200 bg-red-50 text-red-700" : "border-accent-200 bg-accent-50 text-accent-700",
              ].join(" ")}>
                {statusLabel(participation.status)}
              </div>
              <Stepper currentStep={step} rejected={!!isRejected} />
              {statusGuidance(participation) && (
                <div className={[
                  "mt-2 rounded-lg px-3 py-1.5 text-xs font-medium",
                  isRejected ? "bg-red-50 text-red-700" : "bg-accent-50 text-accent-700",
                ].join(" ")}>
                  {statusGuidance(participation)}
                  {dueText(participation) && <span className="mt-0.5 block font-semibold">{dueText(participation)}</span>}
                </div>
              )}
              {canCancel(participation) && (
                <CancelParticipationButton
                  onConfirm={() => startTransition(async () => {
                    const fd = new FormData();
                    fd.set("participation_id", participation.id);
                    await cancelParticipationAction(fd);
                    setParticipations((prev) => prev.map((x) => x.id === participation.id
                      ? { ...x, status: "cancelled", rejection_reason: "크리에이터가 참여를 취소했습니다." } : x));
                    setSelectedEntry(null);
                    showToast("참여를 취소했습니다.");
                  })}
                  disabled={isPending}
                />
              )}
              {participation.rejection_reason && (
                <div className="mt-3 rounded-xl border border-red-200 bg-red-50 p-3">
                  <div className="text-xs font-semibold text-red-700 mb-1">{participation.status === "cancelled" ? "취소 사유" : "반려 사유"}</div>
                  <p className="text-sm text-red-700">{participation.rejection_reason}</p>
                  {isRejected && (
                    <ParticipationCommentThread participationId={participation.id} currentUserId={userId} currentUserName={userName} currentUserRole="creator" />
                  )}
                </div>
              )}
            </div>
          )}

          {participation && ptype === "video_production" && canSubmitWork(participation) && (
            <div className="rounded-xl border border-accent-200 bg-accent-50 p-4 space-y-3">
              <div className="text-sm font-semibold text-accent-800">영상 제출하기</div>
              <input
                type="url"
                placeholder="영상 URL (YouTube, Drive 등)"
                value={videoUrl}
                onChange={(e) => setVideoUrl(e.target.value)}
                className="w-full rounded-xl border border-accent-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-400"
              />
              <div>
                <label className="text-xs font-medium text-accent-700 mb-1 block">영상 원본 파일 첨부 (선택, 10MB 이하)</label>
                <input
                  type="file"
                  accept="video/*"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    if (file.size > 10 * 1024 * 1024) {
                      e.target.value = "";
                      setVideoFile(null);
                      showToast("첨부 영상은 10MB 이하만 보낼 수 있습니다. 더 큰 영상은 링크로 제출해 주세요.");
                      return;
                    }
                    const reader = new FileReader();
                    reader.onload = () => {
                      setVideoFile({ data: reader.result as string, name: file.name, type: file.type });
                    };
                    reader.readAsDataURL(file);
                  }}
                  className="w-full rounded-xl border border-accent-300 bg-white px-3 py-2 text-xs text-gray-600 focus:outline-none"
                />
                {videoFile && <p className="mt-1 text-[10px] text-accent-700">첨부됨: {videoFile.name}</p>}
              </div>
              <textarea
                placeholder="영상 설명 (선택)"
                value={videoNote}
                onChange={(e) => setVideoNote(e.target.value)}
                className="w-full rounded-xl border border-accent-300 bg-white px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-accent-400 min-h-[60px] resize-none"
              />
              <button
                onClick={() => handleVideoSubmit(c.id)}
                disabled={isPending}
                className="brand-primary min-h-11 w-full py-2 text-sm font-semibold disabled:opacity-50"
              >
                영상 제출하기
              </button>
            </div>
          )}

          {ptype === "deploy" && participation && (() => {
            // 분배받은 영상(나에게 배타 분배된 1개). 풀 캠페인은 분배 영상, 레거시는 공유 영상.
            const assigned = assignedVideos[participation.id];
            const isPoolCampaign = distributionInfo[c.id]?.pool;
            const videoSrc = assigned
              ? (assigned.url || assigned.file_data)
              : (isPoolCampaign ? null : c.uploaded_video_url);
            if (!videoSrc) return null;
            const downloaded = assigned?.status === "downloaded" || assigned?.status === "distributed";
            const markDownloaded = () => {
              fetch(`/api/creator/campaigns/${c.id}/download`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ creator_id: userId, participation_id: participation.id }),
              }).catch(() => {});
            };
            return (
            <div className="rounded-xl border border-accent-200 bg-accent-50 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="text-sm font-semibold text-accent-800">📥 배포할 영상 — 퍼가서 내 채널에 올리세요</div>
                {assigned && (
                  <span className={[
                    "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                    downloaded ? "bg-green-100 text-green-700" : "bg-accent-200 text-accent-800",
                  ].join(" ")}>
                    {assigned.status === "distributed" ? "배포완료" : downloaded ? "다운로드됨" : "내게 분배됨"}
                  </span>
                )}
              </div>
              {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
              <video src={videoSrc} controls className="w-full max-h-72 rounded-lg bg-black" />
              <div className="flex flex-wrap gap-2">
                <a
                  href={videoSrc}
                  target="_blank"
                  rel="noreferrer"
                  download={assigned?.file_name ?? ""}
                  onClick={markDownloaded}
                  className="rounded-lg bg-accent-600 px-3 py-2 text-xs font-semibold text-white hover:bg-accent-700"
                >
                  ⬇ 영상 다운로드(퍼가기)
                </a>
                {isWebUrl(videoSrc) && (
                  <button
                    type="button"
                    onClick={async () => showToast(await copyText(videoSrc) ? "영상 링크를 복사했습니다" : "복사하지 못했습니다")}
                    className="rounded-lg border border-accent-400 px-3 py-2 text-xs font-semibold text-accent-700 hover:bg-accent-100"
                  >
                    🔗 영상 링크 복사
                  </button>
                )}
              </div>
              <p className="text-xs text-accent-700">
                이 영상은 회원님에게 배타적으로 분배된 영상입니다. 다운로드해 본인 SNS 채널에 업로드한 뒤, 아래에 게시물 링크를 제출하면 배포 수익이 지급됩니다.
              </p>
            </div>
            );
          })()}

          {participation && ptype === "deploy" && canSubmitWork(participation) && (
            <div className={[
              "rounded-xl border p-4 space-y-3",
              participation.status === "deploy_rejected"
                ? "border-red-200 bg-red-50"
                : "border-green-200 bg-green-50",
            ].join(" ")}>
              <div className={[
                "text-sm font-semibold",
                participation.status === "deploy_rejected" ? "text-red-800" : "text-green-800",
              ].join(" ")}>
                {participation.status === "deploy_rejected" ? "배포 재제출" : "배포 링크 제출"}
              </div>
              {participation.status === "deploy_rejected" && participation.rejection_reason && (
                <div className="rounded-lg bg-white border border-red-200 px-3 py-2 text-xs text-red-700">
                  <span className="font-semibold">반려 사유:</span> {participation.rejection_reason}
                </div>
              )}
              <input
                type="url"
                placeholder="SNS 게시물 URL (배포 링크)"
                value={deployLink}
                onChange={(e) => setDeployLink(e.target.value)}
                className={[
                  "w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2",
                  participation.status === "deploy_rejected"
                    ? "border-red-300 bg-white focus:ring-red-400"
                    : "border-green-300 bg-white focus:ring-green-400",
                ].join(" ")}
              />
              <textarea
                placeholder="메모 (선택)"
                value={deployNote}
                onChange={(e) => setDeployNote(e.target.value)}
                className={[
                  "w-full rounded-xl border px-3 py-2 text-sm focus:outline-none focus:ring-2 min-h-[60px] resize-none",
                  participation.status === "deploy_rejected"
                    ? "border-red-300 bg-white focus:ring-red-400"
                    : "border-green-300 bg-white focus:ring-green-400",
                ].join(" ")}
              />
              <button
                onClick={() => handleDeploySubmit(c.id)}
                disabled={isPending || !deployLink.trim()}
                className={[
                  "w-full rounded-xl py-2 text-sm font-semibold text-gray-900 disabled:opacity-50",
                  participation.status === "deploy_rejected"
                    ? "bg-red-500 hover:bg-red-600"
                    : "bg-green-600 hover:bg-green-700",
                ].join(" ")}
              >
                {participation.status === "deploy_rejected" ? "배포 재제출하기" : "배포 승인 요청"}
              </button>
            </div>
          )}

          {participation?.status === "completed" && (
            <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-center">
              <div className="flex justify-center mb-1.5">
                <PartyPopper size={28} className="text-green-600" strokeWidth={1.5} />
              </div>
              <div className="text-sm font-bold text-green-800">캠페인 완료!</div>
              <div className="mt-1 text-xs text-green-700">
                수익이 지갑에 적립되었습니다.{" "}
                <a href="/creator/wallet" className="underline font-semibold">
                  수익 확인하기 →
                </a>
              </div>
            </div>
          )}

          {!participation && OPEN.includes(c.status) && (
            <div className="flex items-center gap-2">
              {wishButton(c.id)}
              <button
                onClick={() => handleJoin(c.id, ptype)}
                disabled={isPending || isFull(c)}
                className="brand-primary min-h-11 flex-1 py-3 text-sm font-bold disabled:opacity-50"
              >
                {isFull(c) ? "참여마감" : `${slotLabel(c.campaign_type === "story_creation", ptype)} 신청하기`}
              </button>
            </div>
          )}

          <CampaignComments key={c.id} creator campaignId={c.id} initialComments={initialComments[c.id] ?? []} />

          {participation && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <div className="text-sm font-semibold text-gray-700">운영팀과 채팅</div>
              </div>
              <DirectMessageThread
                participationId={participation.id}
                campaignId={c.id}
                creatorId={userId}
                currentUserId={userId}
                currentUserName={userName}
                currentUserRole="creator"
                initialMessages={myDMs}
                onRead={() => setReadChats((prev) => [...prev, participation.id])}
              />
            </div>
          )}
        </div>
      </Dialog>
    );
  }

  // ─── 렌더 ──────────────────────────────────────────────

  return (
    <div>
      {!selectedCampaign && notification}

      <div className="mb-5 flex gap-1 rounded-full border border-gray-200 bg-white p-1 sm:max-w-md">
        {(["available", "wish", "my"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            aria-pressed={tab === t}
            className={[
              "min-h-11 flex-1 rounded-full py-2 text-sm font-semibold transition-colors",
              tab === t
                ? "bg-accent-50 text-accent-700"
                : "text-gray-500 hover:text-gray-800",
            ].join(" ")}
          >
            {t === "available" ? "참여 가능" : t === "wish" ? "찜" : "내 참여"} ({t === "available" ? availableEntries.length : t === "wish" ? wishCount : myParticipationItems.length})
          </button>
        ))}
      </div>

      {/* 모달 */}
      {/* 컴포넌트로 만들면 입력할 때마다 다시 마운트되어 커서가 사라진다. */}
      {renderModal()}

      {/* 탭 콘텐츠 */}
      {tab === "available" ? (
        availableEntries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-14 text-center">
            <p className="font-semibold text-gray-500">참여 가능한 캠페인이 없습니다</p>
            <p className="mt-1 text-sm text-gray-500">현재 모집 중인 캠페인이 없습니다.</p>
          </div>
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {availableEntries.map((entry) => (
              <AvailableCampaignCard
                key={`${entry.campaign.id}-${entry.participationType}`}
                entry={entry}
              />
            ))}
          </div>
        )
      ) : tab === "wish" ? (
        wishCount === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-14 text-center">
            <p className="font-semibold text-gray-500">찜한 캠페인이 없습니다</p>
            <p className="mt-1 text-sm text-gray-500">참여 가능한 캠페인에서 하트를 누르면 여기에 모입니다.</p>
          </div>
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {wishEntries.map((entry) => <AvailableCampaignCard key={`${entry.campaign.id}-${entry.participationType}`} entry={entry} />)}
            {wishClosed.map((c) => (
              <div key={c.id} className="ws-card flex items-center gap-3 border border-gray-200 bg-white p-5">
                <div className="min-w-0 flex-1">
                  <h3 className="line-clamp-2 text-base font-bold text-gray-900">{c.title}</h3>
                  <p className="mt-1 text-sm text-gray-500">
                    {participations.some((p) => p.campaign_id === c.id && p.status !== "cancelled") ? "이미 참여한 캠페인입니다."
                      : !OPEN.includes(c.status) ? "모집이 끝난 캠페인입니다." : "아직 신청을 받지 않습니다. 영상 제작이 끝나면 배포를 신청할 수 있습니다."}
                  </p>
                  <Link href={`/creator/campaigns/${c.id}`} className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-accent-700">상세 보기</Link>
                </div>
                {wishButton(c.id)}
              </div>
            ))}
          </div>
        )
      ) : (
        myParticipationItems.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-gray-200 bg-white px-4 py-14 text-center">
            <p className="font-semibold text-gray-500">참여 중인 캠페인이 없습니다</p>
            <p className="mt-1 text-sm text-gray-500">캠페인에 신청하면 여기에 표시됩니다.</p>
          </div>
        ) : (
          <div className="grid items-start gap-4 xl:grid-cols-2">
            {myParticipationItems.map(({ participation, campaign }) => (
              <MyParticipationCard
                key={participation.id}
                participation={participation}
                campaign={campaign}
              />
            ))}
          </div>
        )
      )}
    </div>
  );
}
