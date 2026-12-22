import Link from "next/link";
import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { roomTotals } from "@/lib/live-room";
import { LIVE_BROADCAST_STATUS_LABELS, type Database, type LiveBroadcast } from "@/lib/schema";
import { updateLiveBroadcastStatusAction } from "@/lib/actions/live-actions";
import { PageHeader, Card } from "@/components/ui";
import { CopyButton, ShareButton, ChatModalButton } from "./LiveCommerceClientButtons";

function StatusBadge({ status }: { status: "scheduled" | "live" | "ended" }) {
  const styles = {
    scheduled: "bg-accent-50 text-accent-700 border border-accent-400/30",
    live: "bg-red-50 text-red-700 border border-red-400/30 animate-pulse",
    ended: "bg-gray-50 text-gray-500 border border-gray-200",
  };
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}>
      {status === "live" && <span className="inline-block h-1.5 w-1.5 rounded-full bg-red-400" />}
      {LIVE_BROADCAST_STATUS_LABELS[status]}
    </span>
  );
}

/** 종료된 방송의 실제 결과 */
function endedStats(db: Database, b: LiveBroadcast) {
  const orders = db.product_orders.filter((o) => o.broadcast_id === b.id && o.status !== "cancelled");
  const minutes = b.started_at && b.ended_at ? Math.max(1, Math.round((Date.parse(b.ended_at) - Date.parse(b.started_at)) / 60_000)) : null;
  return { viewers: roomTotals(b.id).viewers, sales: orders.reduce((sum, o) => sum + o.quantity, 0), minutes };
}

const TABS = [
  { key: "live",      label: "현재 방송중", status: "live" as const },
  { key: "scheduled", label: "예정된 방송", status: "scheduled" as const },
  { key: "ended",     label: "지난 방송",   status: "ended" as const },
];

export default async function LiveCommercePage(
  props: {
    searchParams: Promise<{ tab?: string }>;
  }
) {
  const searchParams = await props.searchParams;
  const user = await requirePartner();
  const db = getDb();
  const broadcasts = (db.live_broadcasts ?? [])
    .filter((b) => b.creator_id === user.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const products = db.products ?? [];

  const liveBroadcasts      = broadcasts.filter((b) => b.status === "live");
  const scheduledBroadcasts = broadcasts.filter((b) => b.status === "scheduled");
  const endedBroadcasts     = broadcasts.filter((b) => b.status === "ended");

  // 기본 탭: live > scheduled > ended (있는 것 우선)
  const defaultTab =
    liveBroadcasts.length > 0 ? "live" :
    scheduledBroadcasts.length > 0 ? "scheduled" : "ended";

  const activeTab = searchParams.tab ?? defaultTab;

  const tabBroadcasts =
    activeTab === "live"      ? liveBroadcasts :
    activeTab === "scheduled" ? scheduledBroadcasts :
    endedBroadcasts;

  const counts = {
    live:      liveBroadcasts.length,
    scheduled: scheduledBroadcasts.length,
    ended:     endedBroadcasts.length,
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <PageHeader
          title="라이브커머스"
          description="YouTube 라이브 방송을 생성하고 상품을 연동해 판매하세요"
        />
        <Link
          href="/creator/live-commerce/new"
          className="flex items-center gap-2 rounded-xl bg-accent-600 px-4 py-2 text-sm font-semibold text-white hover:bg-accent-700 transition"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
            <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
          </svg>
          새 방송 만들기
        </Link>
      </div>

      {/* 탭 */}
      <div className="flex gap-1 border-b border-gray-200 pb-0">
        {TABS.map(({ key, label }) => (
          <Link
            key={key}
            href={`?tab=${key}`}
            className={`flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold border-b-2 transition ${
              activeTab === key
                ? "border-accent-400 text-accent-700"
                : "border-transparent text-gray-500 hover:text-gray-500"
            }`}
          >
            {label}
            {counts[key as keyof typeof counts] > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-xs ${
                activeTab === key ? "bg-accent-50 text-accent-700" : "bg-gray-50 text-gray-500"
              }`}>
                {counts[key as keyof typeof counts]}
              </span>
            )}
          </Link>
        ))}
      </div>

      {/* 방송 목록 */}
      {tabBroadcasts.length === 0 ? (
        <Card className="py-16 text-center">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gray-50 mb-4">
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-700">
              <path d="M4 11a9 9 0 0 1 9 9"/><path d="M4 4a16 16 0 0 1 16 16"/><circle cx="5" cy="19" r="1"/>
            </svg>
          </div>
          <p className="text-gray-500 text-sm mb-4">
            {activeTab === "live" ? "현재 진행중인 방송이 없습니다." :
             activeTab === "scheduled" ? "예정된 방송이 없습니다." :
             "지난 방송 기록이 없습니다."}
          </p>
          {activeTab !== "ended" && (
            <Link
              href="/creator/live-commerce/new"
              className="inline-flex items-center gap-2 rounded-xl bg-accent-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-700 transition"
            >
              새 방송 만들기
            </Link>
          )}
        </Card>
      ) : (
        <div className="space-y-4">
          {tabBroadcasts.map((b) => {
            const linkedProducts = products.filter((p) => b.products.includes(p.id));
            const stats = b.status === "ended" ? endedStats(db, b) : null;

            return (
              <Card key={b.id} className="border-gray-200 bg-white">
                {/* 상단: 제목 + 상태 */}
                <Link href={b.broadcast_url} className="block group">
                  <div className="flex items-center gap-2 mb-1">
                    <StatusBadge status={b.status} />
                    <span className="text-xs text-gray-500">
                      {new Date(b.created_at).toLocaleDateString("ko-KR")}
                    </span>
                  </div>
                  <h3 className="font-semibold text-gray-900 group-hover:text-accent-700 transition">{b.title}</h3>
                  {b.description && (
                    <p className="mt-0.5 text-xs text-gray-500 line-clamp-1">{b.description}</p>
                  )}
                  <div className="mt-1.5 flex items-center gap-2 text-xs text-gray-500">
                    <span>상품 {linkedProducts.length}개 연동</span>
                    {b.youtube_url && (
                      <>
                        <span>·</span>
                        <span className="text-accent-700">YouTube 링크</span>
                      </>
                    )}
                  </div>
                </Link>

                {/* 종료된 방송: 결과 요약 */}
                {stats && (
                  <div className="mt-3 grid grid-cols-3 gap-3 rounded-xl bg-gray-50 p-3">
                    <div className="text-center">
                      <div className="text-base font-bold text-gray-900">{stats.viewers.toLocaleString()}</div>
                      <div className="text-xs text-gray-500">총 시청자</div>
                    </div>
                    <div className="text-center">
                      <div className="text-base font-bold text-accent-700">{stats.sales.toLocaleString()}개</div>
                      <div className="text-xs text-gray-500">상품 판매</div>
                    </div>
                    <div className="text-center">
                      <div className="text-base font-bold text-gray-900">{stats.minutes === null ? "-" : `${stats.minutes}분`}</div>
                      <div className="text-xs text-gray-500">방송 시간</div>
                    </div>
                  </div>
                )}

                {/* 액션 버튼 영역 */}
                <div className="mt-3 flex flex-wrap items-center gap-2 pt-3 border-t border-gray-200">
                  {/* 공통: 링크 복사 + 공유 */}
                  <CopyButton url={b.broadcast_url} />
                  <ShareButton url={b.broadcast_url} title={b.title} />

                  {/* 방송 중/예정: 관리 버튼 */}
                  {(b.status === "live" || b.status === "scheduled") && (
                    <>
                      {/* 방송 수정 */}
                      <Link
                        href={`/creator/live-commerce/${b.id}/edit`}
                        className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-50 transition"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/>
                          <path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/>
                        </svg>
                        방송 수정
                      </Link>

                      {/* 상품 추가하기 */}
                      <Link
                        href={`/creator/live-commerce/${b.id}/products`}
                        className="flex items-center gap-1.5 rounded-lg border border-gray-200 bg-gray-50 px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-50 transition"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/>
                          <line x1="3" y1="6" x2="21" y2="6"/>
                          <path d="M16 10a4 4 0 01-8 0"/>
                        </svg>
                        상품 추가하기
                      </Link>

                      {/* 채팅 관리 (클라이언트 컴포넌트) */}
                      {b.status === "live" && <ChatModalButton broadcastId={b.id} broadcastTitle={b.title} />}
                    </>
                  )}

                  {/* 방송 페이지 이동 */}
                  <Link
                    href={b.broadcast_url}
                    target="_blank"
                    className="flex items-center gap-1.5 rounded-lg bg-accent-50 border border-accent-400/30 px-3 py-1.5 text-xs font-medium text-accent-700 hover:bg-accent-50 transition"
                  >
                    방송 페이지
                  </Link>

                  {/* 상태 변경 */}
                  <div className="ml-auto">
                    {b.status === "scheduled" && (
                      <form action={async () => {
                        "use server";
                        await updateLiveBroadcastStatusAction(b.id, "live");
                      }}>
                        <button type="submit" className="rounded-lg bg-red-50 border border-red-400/30 px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-500/30 transition">
                          방송 시작
                        </button>
                      </form>
                    )}
                    {b.status === "live" && (
                      <form action={async () => {
                        "use server";
                        await updateLiveBroadcastStatusAction(b.id, "ended");
                      }}>
                        <button type="submit" className="rounded-lg bg-gray-50 border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-500 hover:bg-gray-50 transition">
                          방송 종료
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* 전체 통계 요약 (하단) */}
      {broadcasts.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:gap-4">
          {[
            { label: "예정", count: counts.scheduled, color: "text-accent-700" },
            { label: "진행중", count: counts.live, color: "text-red-700" },
            { label: "종료", count: counts.ended, color: "text-gray-500" },
          ].map(({ label, count, color }) => (
            <div key={label} className="rounded-xl border border-gray-200 bg-white p-4 text-center">
              <div className={`text-2xl font-extrabold ${color}`}>{count}</div>
              <div className="mt-0.5 text-xs font-medium text-gray-500">{label}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
