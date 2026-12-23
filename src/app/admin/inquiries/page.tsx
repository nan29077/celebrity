import { formatDateKo } from "@/lib/date";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { ROLE_LABELS } from "@/lib/schema";
import { nameOf } from "@/lib/queries";
import { answerInquiryAction } from "@/lib/actions/buyer-actions";
import { SubmitButton } from "@/components/form";
import { Badge, Card, EmptyState, PageHeader, Textarea } from "@/components/ui";

export default async function AdminInquiriesPage() {
  await requireAdmin();
  const db = getDb();
  // 답변을 기다리는 문의를 먼저 보여 준다.
  const inquiries = [...(db.inquiries ?? [])].sort((a, b) =>
    Number(!!a.answer) - Number(!!b.answer) || b.created_at.localeCompare(a.created_at));

  return (
    <div className="space-y-4">
      <PageHeader title="회원 문의" description="크리에이터와 구매자가 보낸 문의를 확인하고 답변하세요." />
      {inquiries.length === 0 && <EmptyState title="받은 문의가 없습니다" />}
      {inquiries.map((inquiry) => (
        <Card key={inquiry.id}>
          <div className="flex items-start justify-between gap-3">
            <h2 className="min-w-0 break-words font-bold text-gray-900">{inquiry.title}</h2>
            <Badge tone={inquiry.answer ? "green" : "yellow"}>{inquiry.answer ? "답변 완료" : "답변 대기"}</Badge>
          </div>
          <p className="mt-1 text-xs text-gray-600">{ROLE_LABELS[db.profiles.find((p) => p.id === inquiry.user_id)?.role ?? "buyer"]} {nameOf(db, inquiry.user_id)} · {formatDateKo(inquiry.created_at)}</p>
          <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700">{inquiry.content}</p>
          <form action={answerInquiryAction} className="mt-4 space-y-2">
            <input type="hidden" name="id" value={inquiry.id} />
            <Textarea key={inquiry.answered_at} name="answer" aria-label="답변" rows={3} maxLength={2000} required defaultValue={inquiry.answer ?? ""} placeholder="답변을 입력하세요" />
            <SubmitButton size="sm">{inquiry.answer ? "답변 수정" : "답변 보내기"}</SubmitButton>
          </form>
        </Card>
      ))}
    </div>
  );
}
