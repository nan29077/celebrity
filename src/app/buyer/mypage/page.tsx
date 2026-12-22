import { Brand } from "@/components/brand";
import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { logoutAction } from "@/lib/actions/auth-actions";

// 라인형 아이콘 (strokeWidth=1.5, fill=none)
function Icon({ d, size = 20 }: { d: string | string[]; size?: number }) {
  const paths = Array.isArray(d) ? d : [d];
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {paths.map((p, i) => <path key={i} d={p} />)}
    </svg>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-white/10 bg-white/5 p-5 min-w-[100px]">
      <span className="text-2xl font-black text-accent-400">{value}</span>
      <span className="mt-1 text-xs text-white/50 text-center">{label}</span>
    </div>
  );
}

const menuItems = [
  {
    href: "/buyer/purchases",
    icon: ["M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z", "M3 6h18", "M16 10a4 4 0 01-8 0"],
    label: "영상 구매 내역",
    desc: "구매한 영상 목록 확인",
  },
  {
    href: "/buyer/downloads",
    icon: ["M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4", "M7 10l5 5 5-5", "M12 15V3"],
    label: "다운로드 가능 영상",
    desc: "다운로드 가능한 영상 목록",
  },
  {
    href: "/buyer/custom-requests",
    icon: ["M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2", "M9 5a2 2 0 002 2h2a2 2 0 002-2", "M9 5a2 2 0 012-2h2a2 2 0 012 2"],
    label: "영상 제작 의뢰 내역",
    desc: "맞춤 영상 의뢰 현황",
  },
  {
    href: "/buyer/wishlist",
    icon: ["M20.84 4.61a5.5 5.5 0 00-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 00-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 000-7.78z"],
    label: "찜한 영상",
    desc: "관심 영상 목록",
  },
  {
    href: "/buyer/inquiries",
    icon: ["M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"],
    label: "문의 내역",
    desc: "1:1 문의 내역 확인",
  },
];

const pointMenuItems = [
  { href: "/buyer/points", label: "포인트 내역", icon: "M12 2a10 10 0 110 20A10 10 0 0112 2zm0 5v5l3 3" },
  { href: "/buyer/points#discount", label: "할인 잔액", icon: "M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" },
];

const settingItems = [
  { href: "/terms", label: "이용약관" },
  { href: "/#income", label: "이용 가이드" },
];

export default function BuyerMypagePage() {
  const user = requireRole("buyer");
  const db = getDb();

  // 구매자 지갑
  const wallet = db.buyer_wallets?.find((w) => w.buyer_id === user.id);
  const points = wallet?.point_balance ?? 0;
  const discount = wallet?.discount_balance ?? 0;

  // 구매 통계
  const purchases = (db.video_purchases ?? []).filter((p) => p.buyer_id === user.id);
  const totalSpent = purchases.reduce((sum, p) => sum + p.amount, 0);
  const totalDownloads = purchases.reduce((sum, p) => sum + (p.download_count ?? 0), 0);
  const customRequests = (db.custom_requests ?? []).filter((r) => r.buyerId === user.id);

  // 최근 구매 영상 (실제 데이터)
  const recentPurchaseVideos = purchases
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 3)
    .map((p) => {
      const video = db.videos?.find((v) => v.id === p.video_id);
      return video ? { ...video, purchaseAmount: p.amount } : null;
    })
    .filter(Boolean);

  return (
    <main className="min-h-screen bg-[#14121a] py-8">
      <div className="mx-auto max-w-2xl px-4 space-y-4">

        <header className="flex items-center justify-between gap-2">
          <Link className="text-xl" href="/"><Brand light /></Link>
          <nav className="flex gap-4 text-sm font-semibold text-white/80">
            <Link href="/shorts-market">숏폼 마켓</Link>
            <Link href="/live-market">라이브 마켓</Link>
          </nav>
        </header>
        {/* 헤더 프로필 카드 */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-6">
          <div className="flex items-start gap-4">
            {/* 아바타 */}
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-accent-400/15 text-accent-400 ring-1 ring-accent-400/20">
              <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
                <circle cx="12" cy="7" r="4" />
              </svg>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-bold text-white">{user.name}</span>
                <span className="rounded-full bg-accent-400/15 px-2.5 py-0.5 text-xs font-bold text-accent-400 ring-1 ring-accent-400/30">
                  BRONZE
                </span>
              </div>
              <p className="text-sm text-white/50 mt-0.5">{user.email}</p>

              {/* 포인트 & 할인 */}
              <div className="mt-4 flex flex-wrap gap-3">
                <Link href="/buyer/points" className="flex items-center gap-2 rounded-xl bg-accent-400/10 border border-accent-400/20 px-3 py-2 hover:bg-accent-400/15 transition">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-accent-400">
                    <circle cx="12" cy="12" r="10" />
                    <path d="M12 6v6l4 2" />
                  </svg>
                  <span className="text-sm font-bold text-accent-400">{points.toLocaleString()}P</span>
                  <span className="text-xs text-white/40">포인트</span>
                </Link>
                <Link href="/buyer/points#discount" className="flex items-center gap-2 rounded-xl bg-white/5 border border-white/10 px-3 py-2 hover:bg-white/10 transition">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-white/50">
                    <path d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
                  </svg>
                  <span className="text-sm font-semibold text-white/70">{discount.toLocaleString()}원</span>
                  <span className="text-xs text-white/40">할인 잔액</span>
                </Link>
              </div>
            </div>
          </div>
        </div>

        {/* 통계 행 */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="영상 구매 수" value={purchases.length} />
          <StatCard label="누적 결제금액" value={`${(totalSpent / 10000).toFixed(0)}만원`} />
          <StatCard label="다운로드 수" value={totalDownloads} />
          <StatCard label="의뢰 수" value={customRequests.length} />
        </div>

        {/* 최근 구매 영상 */}
        <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-bold text-white">최근 구매 영상</h2>
            <Link href="/buyer/purchases" className="text-xs text-accent-400 hover:text-accent-300 font-semibold transition">
              전체 보기 →
            </Link>
          </div>
          {recentPurchaseVideos.length === 0 ? (
            <div className="py-8 text-center text-sm text-white/30">구매한 영상이 없습니다.</div>
          ) : (
            <div className="flex gap-3 overflow-x-auto pb-1">
              {recentPurchaseVideos.map((video) => video && (
                <div key={video.id} className="shrink-0 w-44 rounded-xl overflow-hidden border border-white/10 bg-white/5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={video.thumbnail_url ?? "https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?w=300&q=80"}
                    alt={video.title}
                    className="h-24 w-full object-cover opacity-90"
                  />
                  <div className="p-2.5">
                    <p className="text-xs font-medium text-white/80 line-clamp-2 leading-snug">{video.title}</p>
                    <p className="mt-1.5 text-xs font-bold text-accent-400">{video.price.toLocaleString()}원</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 메인 메뉴 */}
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <div className="px-5 py-3 border-b border-white/10">
            <span className="text-xs font-bold uppercase tracking-widest text-white/30">내 활동</span>
          </div>
          {menuItems.map((item, idx) => (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-4 px-5 py-4 hover:bg-accent-400/5 transition ${idx !== menuItems.length - 1 ? "border-b border-white/10" : ""}`}
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-400/10 text-accent-400 group-hover:bg-accent-400/20 transition">
                <Icon d={item.icon} size={18} />
              </span>
              <div className="flex-1 min-w-0">
                <span className="block text-sm font-semibold text-white group-hover:text-accent-400 transition">{item.label}</span>
                <span className="block text-xs text-white/40">{item.desc}</span>
              </div>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-white/20 shrink-0 group-hover:text-accent-400/60 transition">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          ))}
        </div>

        {/* 혜택 섹션 */}
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <div className="px-5 py-3 border-b border-white/10">
            <span className="text-xs font-bold uppercase tracking-widest text-white/30">혜택</span>
          </div>
          {pointMenuItems.map((item, idx) => (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center gap-4 px-5 py-4 hover:bg-accent-400/5 transition ${idx !== pointMenuItems.length - 1 ? "border-b border-white/10" : ""}`}
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-400/10 text-accent-400 group-hover:bg-accent-400/20 transition">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d={item.icon} />
                </svg>
              </span>
              <span className="text-sm font-semibold text-white group-hover:text-accent-400 transition">{item.label}</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="ml-auto text-white/20 group-hover:text-accent-400/60 transition">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          ))}
        </div>

        {/* 이용 안내 섹션 */}
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <div className="px-5 py-3 border-b border-white/10">
            <span className="text-xs font-bold uppercase tracking-widest text-white/30">설정 & 지원</span>
          </div>
          {settingItems.map((item, idx) => (
            <Link
              key={item.href}
              href={item.href}
              className={`group flex items-center justify-between px-5 py-4 hover:bg-white/5 transition ${idx !== settingItems.length - 1 ? "border-b border-white/10" : ""}`}
            >
              <span className="text-sm font-medium text-white/70 group-hover:text-white transition">{item.label}</span>
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="text-white/20 group-hover:text-white/40 transition">
                <polyline points="9 18 15 12 9 6" />
              </svg>
            </Link>
          ))}
        </div>

        {/* 로그아웃 */}
        <div className="rounded-2xl border border-white/10 bg-white/5 overflow-hidden">
          <form action={logoutAction}>
            <button
              type="submit"
              className="flex w-full items-center justify-center gap-2 px-5 py-4 text-sm font-medium text-white/40 hover:text-red-400 hover:bg-red-400/5 transition"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 01-2-2V5a2 2 0 012-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              로그아웃
            </button>
          </form>
        </div>

        <div className="pb-6" />
      </div>
    </main>
  );
}
