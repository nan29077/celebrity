import { formatDateKo } from "@/lib/date";
import { getDb } from "@/lib/db";
import { Badge } from "@/components/ui";
import { InquiryForm } from "@/components/forms/inquiry-form";

/** 문의 보내기와 내 문의 목록. 구매자와 크리에이터 화면이 함께 쓴다. */
export function Inquiries({ userId }: { userId: string }) {
  const inquiries = (getDb().inquiries ?? []).filter((i) => i.user_id === userId)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <>
      <InquiryForm />

      <div className="mt-5 space-y-3">
        {inquiries.length === 0 && <p className="py-8 text-center text-sm text-gray-600">아직 보낸 문의가 없습니다.</p>}
        {inquiries.map((inquiry) => (
          <article key={inquiry.id} className="ws-card border border-gray-200 bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <h2 className="min-w-0 break-words text-sm font-bold text-gray-900">{inquiry.title}</h2>
              <Badge tone={inquiry.answer ? "green" : "yellow"}>{inquiry.answer ? "답변 완료" : "답변 대기"}</Badge>
            </div>
            <p className="mt-1 text-xs text-gray-600">{formatDateKo(inquiry.created_at)}</p>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700">{inquiry.content}</p>
            {inquiry.answer && (
              <div className="mt-4 rounded-xl bg-accent-50 p-4 text-sm">
                <strong className="text-accent-700">크레비오 답변</strong>
                <p className="mt-1 whitespace-pre-wrap break-words text-gray-700">{inquiry.answer}</p>
              </div>
            )}
          </article>
        ))}
      </div>
    </>
  );
}
