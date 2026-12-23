import { requirePartner } from "@/lib/auth";
import { LinkButton, PageHeader } from "@/components/ui";
import { ShortsForm } from "@/components/shorts-market/shorts-form";

export default async function CreatorShortsNewPage() {
  await requirePartner();
  return (
    <div className="mx-auto max-w-xl">
      <PageHeader
        title="숏폼 등록 신청"
        description="관리자 심사 후 숏폼 마켓에 노출됩니다."
        action={<LinkButton href="/creator/shorts-market" variant="outline">숏폼 판매 목록</LinkButton>}
      />
      <ShortsForm />
    </div>
  );
}
