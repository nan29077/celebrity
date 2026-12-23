import { requirePartner } from "@/lib/auth";
import { LinkButton, PageHeader } from "@/components/ui";
import { Inquiries } from "@/components/inquiries";

export default async function CreatorInquiriesPage() {
  const user = await requirePartner();

  return (
    <section>
      <div className="mx-auto max-w-3xl">
        <PageHeader
          title="문의하기"
          description="문의 내용을 보내고 답변을 확인하세요."
          action={<LinkButton href="/creator" variant="outline">대시보드</LinkButton>}
        />
        <Inquiries userId={user.id} />
      </div>
    </section>
  );
}
