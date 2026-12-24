"use client";

import { useEffect, useState } from "react";
import { PageHeader, StatCard, Button } from "@/components/ui";
import { ReasonDialog } from "@/components/reason-dialog";
import { AdminFilters } from "../filters";
import { formatDate } from "@/lib/date";
import { IconFilm, IconUsers, IconTag, IconClock } from "@/components/icons";

// ─── 타입 ──────────────────────────────────────────────────────────────────

interface VideoRow {
  id: string;
  title: string;
  creator_name: string;
  platform: string;
  price: number;
  studio_price?: number;
  studio_enabled: boolean;
  studio_approved: boolean;
  studio_approved_at?: string;
  thumbnail_url?: string | null;
  created_at: string;
}

interface RequestRow {
  id: string;
  title: string;
  description: string;
  budget: number;
  platform: string[];
  status: string;
  buyer_name: string;
  buyer_id: string;
  accepted_creator_id?: string;
  accepted_at?: string;
  created_at: string;
}

// ─── 헬퍼 ──────────────────────────────────────────────────────────────────

function formatKRW(n: number) {
  return n.toLocaleString("ko-KR") + "원";
}

const STATUS_MAP: Record<string, { label: string; cls: string }> = {
  open:        { label: "모집중",    cls: "bg-blue-100 text-blue-700" },
  in_progress: { label: "진행중",    cls: "bg-accent-100 text-accent-800" },
  completed:   { label: "완료",      cls: "bg-green-100 text-green-700" },
  cancelled:   { label: "취소됨",    cls: "bg-gray-100 text-gray-500" },
};

const PLATFORM_LABELS: Record<string, string> = {
  youtube: "YouTube",
  instagram: "Instagram",
  tiktok: "TikTok",
  facebook: "Facebook",
};

// ─── 컴포넌트 ──────────────────────────────────────────────────────────────

export default function AdminStudioPage() {
  const [pendingVideos, setPendingVideos] = useState<VideoRow[]>([]);
  const [approvedVideos, setApprovedVideos] = useState<VideoRow[]>([]);
  const [requests, setRequests] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"pending" | "approved" | "requests">("pending");
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchData = async () => {
    try {
      const res = await fetch("/api/admin/studio/status");
      if (!res.ok) throw new Error();
      const data = await res.json();
      setPendingVideos(data.pendingVideos ?? []);
      setApprovedVideos(data.approvedVideos ?? []);
      setRequests(data.requests ?? []);
    } catch {
      setError("목록을 불러오지 못했습니다. 새로고침해 주세요.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { fetchData(); }, []);

  const handleAction = async (videoId: string, action: "approve" | "reject", reason?: string) => {
    setActionLoading(videoId + action);
    setError("");
    try {
      const res = await fetch("/api/admin/studio/approve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ video_id: videoId, action, reason }),
      });
      if (!res.ok) setError((await res.json().catch(() => null))?.error ?? "처리하지 못했습니다. 다시 시도해 주세요.");
      await fetchData();
    } catch {
      setError("처리하지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.");
    } finally {
      setActionLoading(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="셀러 스튜디오 연동 관리" description="영상 판매 노출 승인 및 의뢰 현황을 관리합니다." />

      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <StatCard label="승인 대기" value={pendingVideos.length + "건"} accent="pink" />
        <StatCard label="판매 중" value={approvedVideos.length + "건"} accent="gray" />
        <StatCard label="의뢰 현황" value={requests.length + "건"} accent="yellow" />
      </div>

      <AdminFilters label="스튜디오 목록" options={[
        { label: "승인 대기", active: tab === "pending", onSelect: () => setTab("pending") },
        { label: "판매 중 영상", active: tab === "approved", onSelect: () => setTab("approved") },
        { label: "제작 의뢰", active: tab === "requests", onSelect: () => setTab("requests") },
      ]} />

      {error && <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {/* 탭 콘텐츠 */}
      {loading ? (
        <div className="py-20 text-center text-sm text-gray-500">로딩 중...</div>
      ) : (
        <>
          {/* 승인 대기 */}
          {tab === "pending" && (
            <div>
              {pendingVideos.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center text-sm text-gray-500">
                  승인 대기 중인 영상이 없습니다.
                </div>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                  {pendingVideos.map((v) => (
                    <div key={v.id} className="flex flex-col rounded-2xl border border-yellow-200 bg-white p-4 gap-3">
                      {/* 썸네일 */}
                      <div className="aspect-video w-full overflow-hidden rounded-xl bg-gray-100 flex items-center justify-center">
                        {v.thumbnail_url ? (
                          <img src={v.thumbnail_url} alt={v.title} loading="lazy" decoding="async" className="h-full w-full object-cover" />
                        ) : (
                          <IconFilm size={28} className="text-gray-500" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-bold text-gray-900 truncate">{v.title}</h3>
                        <p className="text-xs text-gray-500 mt-0.5">
                          {PLATFORM_LABELS[v.platform] ?? v.platform} · {v.creator_name}
                        </p>
                      </div>
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-semibold text-accent-600">{formatKRW(v.price)}</span>
                        {v.studio_price && (
                          <span className="text-xs text-accent-600">셀러 스튜디오가 {formatKRW(v.studio_price)}</span>
                        )}
                      </div>
                      <div className="flex gap-2 border-t border-gray-100 pt-3">
                        <Button
                          onClick={() => handleAction(v.id, "approve")}
                          disabled={actionLoading === v.id + "approve"}
                          className="flex-1"
                        >
                          승인
                        </Button>
                        <ReasonDialog action={(fd) => handleAction(v.id, "reject", String(fd.get("reason")))} fields={{}} label="거절" title="판매 신청 거절"
                          placeholder="크리에이터에게 전할 사유를 적어 주세요" className="flex-1" />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 승인된 판매 중 영상 */}
          {tab === "approved" && (
            <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
              {approvedVideos.length === 0 ? (
                <div className="py-16 text-center text-sm text-gray-500">셀러 스튜디오 판매 중인 영상이 없습니다.</div>
              ) : (
                <table className="ws-records w-full text-sm">
                  <thead className="bg-gray-50 text-left text-xs font-bold text-gray-500">
                    <tr>
                      <th className="px-4 py-3">제목</th>
                      <th className="px-4 py-3">크리에이터</th>
                      <th className="px-4 py-3">플랫폼</th>
                      <th className="px-4 py-3">가격</th>
                      <th className="px-4 py-3">승인일</th>
                      <th className="px-4 py-3">관리</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {approvedVideos.map((v) => (
                      <tr key={v.id} className="hover:bg-gray-50/50">
                        <td data-label="제목" className="px-4 py-3 font-medium text-gray-900 lg:max-w-[160px] lg:truncate">{v.title}</td>
                        <td data-label="크리에이터" className="px-4 py-3 text-gray-600">{v.creator_name}</td>
                        <td data-label="플랫폼" className="px-4 py-3 text-gray-500">{PLATFORM_LABELS[v.platform] ?? v.platform}</td>
                        <td data-label="가격" className="px-4 py-3 font-semibold text-accent-600">{formatKRW(v.studio_price ?? v.price)}</td>
                        <td data-label="승인일" className="px-4 py-3 text-xs text-gray-500">{v.studio_approved_at ? formatDate(v.studio_approved_at) : "-"}</td>
                        <td data-label="관리" className="px-4 py-3">
                          <ReasonDialog action={(fd) => handleAction(v.id, "reject", String(fd.get("reason")))} fields={{}} label="노출 해제" title="스튜디오 노출 해제"
                            placeholder="크리에이터에게 전할 사유를 적어 주세요" className="min-h-10 px-3 py-1" />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          )}

          {/* 셀러 스튜디오 의뢰 */}
          {tab === "requests" && (
            <div className="space-y-3">
              {requests.length === 0 ? (
                <div className="rounded-2xl border border-gray-200 bg-white py-16 text-center text-sm text-gray-500">
                  셀러 스튜디오 의뢰가 없습니다.
                </div>
              ) : (
                requests.map((r) => {
                  const st = STATUS_MAP[r.status] ?? { label: r.status, cls: "bg-gray-100 text-gray-500" };
                  return (
                    <div key={r.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                      <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <h3 className="font-bold text-gray-900">{r.title}</h3>
                            <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${st.cls}`}>
                              {st.label}
                            </span>
                          </div>
                          <p className="mt-1 text-sm text-gray-500 line-clamp-2">{r.description}</p>
                        </div>
                        <span className="shrink-0 font-bold text-accent-600">{formatKRW(r.budget)}</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
                        <span className="flex items-center gap-1">
                          <IconUsers size={11} />
                          구매자: {r.buyer_name} ({r.buyer_id})
                        </span>
                        <span className="flex items-center gap-1">
                          <IconTag size={11} />
                          {r.platform.map((p) => PLATFORM_LABELS[p] ?? p).join(", ")}
                        </span>
                        <span className="flex items-center gap-1">
                          <IconClock size={11} />
                          {formatDate(r.created_at)}
                        </span>
                        {r.accepted_creator_id && (
                          <span className="text-accent-600 font-semibold">
                            수락 크리에이터 ID: {r.accepted_creator_id}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
