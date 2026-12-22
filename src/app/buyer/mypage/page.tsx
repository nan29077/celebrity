import { MediaImage } from "@/components/media-image";
import Link from "next/link";
import { ShoppingBag, Wallet, TicketPercent, Download } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { formatKRW, formatPoint } from "@/lib/money";
import { Welcome, Trend, Metrics, Shortcuts } from "@/components/dashboard";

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
    <div className="dash">
      <Welcome room="commerce" label="My Collection" title={user.name + "님, 반가워요!"}
        description={<>구매한 영상 <strong>{purchases.length}개</strong> · 제작 의뢰 <strong>{customRequests.length}건</strong></>}
        primary={["숏폼 마켓", "/shorts-market"]} secondary={["제작 의뢰하기", "/buyer/custom-requests/new"]} />
      <Metrics items={[
        [Wallet, "보유 포인트", formatPoint(points), "/buyer/points"],
        [TicketPercent, "할인 잔액", formatKRW(discount), "/buyer/points#discount"],
        [ShoppingBag, "누적 결제금액", formatKRW(totalSpent), "/buyer/purchases"],
        [Download, "다운로드", totalDownloads + "회", "/buyer/downloads"],
      ]} />
      <div className="dash-charts">
        <Trend title="영상 구매 금액" unit="원" rows={purchases} />
        <Shortcuts title="내 활동" items={[
          ["구매 내역", purchases.length + "건", "/buyer/purchases"],
          ["다운로드 가능 영상", "", "/buyer/downloads"],
          ["영상 제작 의뢰", customRequests.length + "건", "/buyer/custom-requests"],
          ["찜한 영상", "", "/buyer/wishlist"],
          ["문의 내역", "", "/buyer/inquiries"],
        ]} />
      </div>
      <section className="dash-panel">
        <h2>최근 구매 영상<Link href="/buyer/purchases">전체 보기</Link></h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recentPurchaseVideos.length === 0 && <p className="text-sm text-gray-500">구매한 영상이 없습니다.</p>}
          {recentPurchaseVideos.map(video => video && (
            <Link key={video.id} href="/buyer/purchases" className="flex items-center gap-3">
              <MediaImage src={video.thumbnail_url ?? undefined} className="h-20 w-24 rounded-xl object-cover" alt="" />
              <div className="text-sm font-semibold">
                <span className="line-clamp-2">{video.title}</span>
                <p className="mt-1 text-accent-600">{formatKRW(video.purchaseAmount)}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <div className="flex flex-wrap items-center gap-4 px-1 text-sm text-gray-600">
        <span className="mr-auto">{user.email} · BRONZE</span>
        <Link href="/live-market">라이브 마켓</Link>
        <Link href="/terms">이용약관</Link>
        <Link href="/#income">이용 가이드</Link>
      </div>
    </div>
  );
}
