import { requireRole } from "@/lib/auth";
import { LinkButton, PageHeader } from "@/components/ui";
import { Inquiries } from "@/components/inquiries";

export default async function BuyerInquiriesPage() {
  const user = await requireRole("buyer");

  return (
    <section>
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="문의하기"
          description="문의 내용을 보내고 답변을 확인하세요."
          action={<LinkButton href="/buyer/mypage" variant="outline">구매자 대시보드</LinkButton>}
        />
        <Inquiries userId={user.id} />
      </div>
    </section>
  );
}
