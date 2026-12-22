import Link from "next/link";
import { requireRole } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { Badge } from "@/components/ui";
import { InquiryForm } from "@/components/forms/inquiry-form";

export default async function BuyerInquiriesPage() {
  const user = await requireRole("buyer");
  const inquiries = (getDb().inquiries ?? []).filter((i) => i.user_id === user.id)
    .sort((a, b) => b.created_at.localeCompare(a.created_at));

  return (
    <section>
      <div className="max-w-3xl">
        <div className="ws-title mb-5 flex items-center gap-3">
          <Link aria-label="구매자 대시보드" href="/buyer/mypage" className="text-gray-500 hover:text-gray-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-gray-900">문의하기</h1>
        </div>

        <InquiryForm />

        <div className="mt-5 space-y-3">
          {inquiries.length === 0 && <p className="py-8 text-center text-sm text-gray-600">아직 보낸 문의가 없습니다.</p>}
          {inquiries.map((inquiry) => (
            <article key={inquiry.id} className="rounded-2xl border border-gray-100 bg-white p-5">
              <div className="flex items-start justify-between gap-3">
                <h2 className="min-w-0 break-words text-sm font-bold text-gray-900">{inquiry.title}</h2>
                <Badge tone={inquiry.answer ? "green" : "yellow"}>{inquiry.answer ? "답변 완료" : "답변 대기"}</Badge>
              </div>
              <p className="mt-1 text-xs text-gray-600">{new Date(inquiry.created_at).toLocaleDateString("ko-KR")}</p>
              <p className="mt-3 whitespace-pre-wrap break-words text-sm text-gray-700">{inquiry.content}</p>
              {inquiry.answer && (
                <div className="mt-4 rounded-xl bg-accent-50 p-4 text-sm">
                  <strong className="text-accent-700">셀러브리티 답변</strong>
                  <p className="mt-1 whitespace-pre-wrap break-words text-gray-700">{inquiry.answer}</p>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
