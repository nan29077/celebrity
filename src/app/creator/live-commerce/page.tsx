import { formatDateKo } from "@/lib/date";
import Link from "next/link";
import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { roomTotals } from "@/lib/live-room";
import { LIVE_BROADCAST_STATUS_LABELS, type Database, type LiveBroadcast } from "@/lib/schema";
import { deleteLiveBroadcastAction, updateLiveBroadcastStatusAction } from "@/lib/actions/live-actions";
import { Plus } from "lucide-react";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SubmitButton } from "@/components/form";
import { EmptyState, LinkButton, PageHeader, Card } from "@/components/ui";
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
  { key: "live",      label: "방송 중", status: "live" as const },
  { key: "scheduled", label: "방송 예정", status: "scheduled" as const },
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

  const activeTab = TABS.find((t) => t.key === searchParams.tab)?.key ?? defaultTab;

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
      <PageHeader
        title="라이브커머스"
        description="YouTube 라이브 방송을 만들고 판매할 상품을 연결하세요."
        action={<LinkButton href="/creator/live-commerce/new"><Plus size={16} />새 방송 만들기</LinkButton>}
      />

      {/* 탭 */}
      <div className="grid grid-cols-3 gap-1 rounded-full border border-gray-200 bg-white p-1 sm:max-w-lg">
        {TABS.map(({ key, label }) => (
          <Link
            key={key}
            href={`?tab=${key}`}
            aria-current={activeTab === key ? "page" : undefined}
            className={`flex min-h-11 flex-wrap items-center justify-center gap-1 rounded-full py-2 text-[13px] font-semibold transition sm:text-sm ${
              activeTab === key
                ? "bg-accent-50 text-accent-700"
                : "text-gray-600 hover:bg-gray-50"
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
        <EmptyState
          title={activeTab === "live" ? "현재 진행 중인 방송이 없습니다." :
            activeTab === "scheduled" ? "예정된 방송이 없습니다." : "지난 방송 기록이 없습니다."}
          action={activeTab !== "ended" && <LinkButton href="/creator/live-commerce/new">새 방송 만들기</LinkButton>}
        />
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
                      {formatDateKo(b.created_at)}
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
                <div className="mt-3 grid grid-cols-2 items-center gap-2 border-t border-gray-200 pt-3 sm:flex sm:flex-wrap [&>a]:min-h-11 [&>a]:justify-center [&>button]:min-h-11 [&>button]:justify-center">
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
                    {b.status === "ended" && b.replay_url ? "다시보기" : "방송 페이지"}
                  </Link>

                  {/* 상태 변경 */}
                  {b.status === "scheduled" && (
                    <form action={updateLiveBroadcastStatusAction} className="sm:ml-auto">
                      <input type="hidden" name="id" value={b.id} />
                      <input type="hidden" name="status" value="live" />
                      <SubmitButton className="w-full !rounded-lg px-3 py-1.5 text-xs">방송 시작</SubmitButton>
                    </form>
                  )}
                  {b.status === "live" && (
                    <ConfirmDialog action={updateLiveBroadcastStatusAction} fields={{ id: b.id, status: "ended" }}
                      label="방송 종료" title="방송 종료" confirm="종료하기" className="rounded-lg px-3 py-1.5 text-xs sm:ml-auto"
                      description="종료하면 채팅과 상품 구매가 바로 닫힙니다. 종료한 방송은 다시 시작할 수 없습니다." />
                  )}
                  {b.status !== "live" && !db.product_orders.some((o) => o.broadcast_id === b.id) && (
                    <ConfirmDialog action={deleteLiveBroadcastAction} fields={{ id: b.id }}
                      label="방송 삭제" title="방송 삭제" confirm="삭제하기" className={`rounded-lg px-3 py-1.5 text-xs ${b.status === "ended" ? "sm:ml-auto" : ""}`}
                      description={`"${b.title}" 방송과 채팅 기록을 지웁니다. 지운 방송은 되돌릴 수 없습니다.`} />
                  )}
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
