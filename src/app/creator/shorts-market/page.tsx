import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import type { ShortsMarketStatus } from "@/lib/schema";

const STATUS_LABELS: Record<ShortsMarketStatus, string> = {
  pending: "심사 중",
  approved: "승인됨",
  rejected: "거절됨",
};
const STATUS_COLORS: Record<ShortsMarketStatus, string> = {
  pending: "bg-yellow-500/20 text-yellow-400",
  approved: "bg-green-500/20 text-green-400",
  rejected: "bg-red-500/20 text-red-400",
};

function formatPrice(n: number) { return n.toLocaleString("ko-KR") + "원"; }

function PlusIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19"/>
      <line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}

export default async function CreatorShortsMarketPage() {
  const user = await requireRole("creator");
  const db = getDb();
  const myItems = (db.shorts_market_items ?? [])
    .filter((i) => i.creator_id === user.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">내 숏폼 관리</h1>
          <p className="mt-1 text-sm text-white/50">등록한 숏폼 목록과 승인 현황을 확인하세요.</p>
        </div>
        <Link
          href="/creator/shorts-market/new"
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-purple to-brand-pink px-4 py-2 text-sm font-semibold text-white"
        >
          <PlusIcon />
          숏폼 등록
        </Link>
      </div>

      <div>
        {myItems.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-white/5 p-12 text-center">
            <p className="text-4xl">🎬</p>
            <p className="mt-3 text-sm text-white/50">아직 등록한 숏폼이 없습니다.</p>
            <Link
              href="/creator/shorts-market/new"
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-brand-purple to-brand-pink px-5 py-2.5 text-sm font-semibold text-white"
            >
              <PlusIcon />첫 숏폼 등록하기
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {myItems.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 rounded-2xl border border-white/10 bg-white/5 p-4"
              >
                {/* 썸네일 */}
                <div className="relative h-20 w-32 shrink-0 overflow-hidden rounded-xl bg-black">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.thumbnail_url}
                    alt={item.title}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2">
                  <div className="flex items-start justify-between gap-2">
                    <p className="line-clamp-2 text-sm font-semibold text-white">{item.title}</p>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-medium ${STATUS_COLORS[item.status]}`}>
                      {STATUS_LABELS[item.status]}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 text-xs text-white/50">
                    <span>{item.category}</span>
                    <span>·</span>
                    <span>{formatPrice(item.price)}</span>
                    <span>·</span>
                    <span>{new Date(item.created_at).toLocaleDateString("ko-KR")}</span>
                  </div>

                  {item.status === "rejected" && item.reject_reason && (
                    <p className="rounded-lg bg-red-500/10 px-3 py-1.5 text-xs text-red-400">
                      거절 사유: {item.reject_reason}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
