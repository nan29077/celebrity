import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { PageHeader, Card, StatCard, LinkButton } from "@/components/ui";
import { isSellable, creatorCommission } from "@/lib/commerce";
import { formatKRW } from "@/lib/money";
import { ShortsCommercePanel, type SourceVideo } from "@/components/commerce/shorts-commerce-panel";
import { IconInfo } from "@/components/icons";

export const dynamic = "force-dynamic";

export default async function CreatorShortsCommercePage() {
  const user = await requirePartner();
  const db = getDb();

  const products = db.products.filter(isSellable);
  const categories = db.product_categories;
  const channels = db.creator_youtube_channels.filter((c) => c.creator_id === user.id);
  const links = db.creator_shorts_links.filter((s) => s.creator_id === user.id);

  // 셀러 스튜디오에서 구매했거나 이용 가능한 영상 (구매는 셀러 스튜디오 앱에서 진행)
  const purchasedIds = new Set(
    db.video_purchases
      .filter((p) => p.buyer_id === user.id && ["paid", "completed"].includes(p.status))
      .map((p) => p.video_id)
  );
  const studioVideos: SourceVideo[] = db.videos
    .filter((v) => purchasedIds.has(v.id) || v.studio_approved)
    .map((v) => ({
      id: v.id,
      title: v.title,
      url: v.preview_video_url || "",
      thumbnail: v.thumbnail_url ?? null,
    }));

  const orders = db.product_orders.filter((o) => o.creator_id === user.id && o.shorts_link_id && o.status !== "cancelled");
  const linkedCount = links.filter((l) => l.linked_product_ids.length > 0).length;
  const productMap = new Map(products.map((p) => [p.id, p]));
  const potential = links.reduce(
    (sum, l) => sum + l.linked_product_ids.reduce((s, id) => {
      const p = productMap.get(id);
      return p ? s + creatorCommission(p) : s;
    }, 0),
    0
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="유튜브 쇼츠 커머스"
        description="본인 쇼츠에 상품을 연동해 판매 수익을 올리세요. 관리자가 등록한 상품 중에서 선택할 수 있습니다."
        action={<LinkButton href="/creator/social" variant="outline" size="sm">운영 채널 관리</LinkButton>}
      />

      <div className="grid gap-4 grid-cols-2 xl:grid-cols-4">
        <StatCard label="등록한 쇼츠" value={`${links.length}개`} accent="purple" />
        <StatCard label="상품 연동된 쇼츠" value={`${linkedCount}개`} accent="pink" />
        <StatCard label="연동 상품 판매 시 예상 수익" value={formatKRW(potential)} accent="yellow" />
        <StatCard label="쇼츠 상품 판매·수수료" value={`${orders.length}건 · ${formatKRW(orders.reduce((sum, o) => sum + o.creator_commission, 0))}`} accent="gray" />
      </div>

      <Card className="border-accent-600/20 bg-gradient-to-br from-accent-600/5 to-brand-pink/5">
        <h2 className="text-base font-bold text-gray-900">어떻게 수익이 나나요?</h2>
        <ol className="mt-2 space-y-1.5 text-sm text-gray-600">
          <li>1. 운영용 유튜브 채널을 등록하고 숏폼(쇼츠) 영상을 제작하거나 셀러 스튜디오에서 구매한 영상을 활용합니다.</li>
          <li>2. 업로드한 쇼츠 링크를 입력하고 영상에 어울리는 상품을 추천받습니다.</li>
          <li>3. 상품을 연결하면 <b>상품 페이지</b>가 만들어집니다. 주소를 복사해 쇼츠 설명이나 고정 댓글에 넣으세요.</li>
          <li>4. 구매자가 상품 페이지에서 주문하면 <b>판매가 × 수수료율</b>만큼 수익이 쌓이고, 배송이 끝나면 출금할 수 있습니다. 외부 쇼핑몰 주문은 집계되지 않습니다.</li>
        </ol>
        <p className="mt-3 flex items-start gap-1.5 text-xs text-gray-500">
          <IconInfo size={14} className="mt-0.5 shrink-0" />
          <span>영상을 직접 제작하기 어렵다면 <b>셀러 스튜디오</b>에서 영상을 구매해 운영할 수 있습니다. (할인가 구매는 셀러 스튜디오 앱에서 진행)</span>
        </p>
      </Card>

      <ShortsCommercePanel
        products={products}
        categories={categories}
        channels={channels}
        links={links}
        studioVideos={studioVideos}
      />
    </div>
  );
}
