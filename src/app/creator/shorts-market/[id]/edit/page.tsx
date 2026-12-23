import { notFound } from "next/navigation";
import { requirePartner } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { LinkButton, PageHeader } from "@/components/ui";
import { ShortsForm } from "@/components/shorts-market/shorts-form";

export default async function CreatorShortsEditPage(props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const user = await requirePartner();
  const item = getDb().shorts_market_items?.find((i) => i.id === id && i.creator_id === user.id);
  if (!item) notFound();
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="숏폼 수정"
        description="고친 내용은 심사를 거쳐 마켓에 반영됩니다."
        action={<LinkButton href="/creator/shorts-market" variant="outline">숏폼 판매 목록</LinkButton>}
      />
      {item.status === "rejected" && item.reject_reason && <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">거절 사유: {item.reject_reason}</p>}
      <ShortsForm item={item} />
    </div>
  );
}
