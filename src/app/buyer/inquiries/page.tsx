import Link from "next/link";
import { requireRole } from "@/lib/auth";

export default function BuyerInquiriesPage() {
  requireRole("buyer");

  return (
    <main className="min-h-screen bg-gray-50 py-8">
      <div className="mx-auto max-w-3xl px-4">
        <div className="mb-5 flex items-center gap-3">
          <Link href="/buyer/mypage" className="text-gray-400 hover:text-gray-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-gray-900">문의 내역</h1>
        </div>

        <div className="rounded-2xl bg-white border border-gray-100 p-12 text-center">
          <svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-3 text-gray-300">
            <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
          </svg>
          <p className="text-gray-400 text-sm">문의 내역이 없습니다.</p>
          <Link href="/#income" className="mt-3 inline-block text-sm font-semibold text-accent-500 hover:text-accent-600">
            이용 가이드 →
          </Link>
        </div>
      </div>
    </main>
  );
}
