import { requireAdmin } from "@/lib/auth";
import Link from "next/link";
import { formatDate } from "@/lib/date";
import { getDb } from "@/lib/db";
import { PageHeader, EmptyState } from "@/components/ui";
import { SubmitButton } from "@/components/form";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { ROLE_LABELS } from "@/lib/schema";
import { nameOf } from "@/lib/queries";
import { statusLabel, statusTone } from "@/lib/labels";
import { setMemberStatusAction } from "@/lib/actions/admin-actions";
import { AdminFilters } from "../filters";
import { AdminSearch, matches, searchText } from "../search";

const toneClass: Record<string, string> = {
  gray:   "bg-gray-100 text-gray-600",
  green:  "bg-green-100 text-green-700",
  yellow: "bg-yellow-100 text-yellow-700",
  red:    "bg-red-100 text-red-700",
  blue:   "bg-blue-100 text-blue-700",
  purple: "bg-purple-100 text-purple-700",
};

type Tab = "all" | "creator" | "buyer" | "suspended";

const TABS: { key: Tab; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "creator", label: "크리에이터" },
  { key: "buyer", label: "구매자" },
  { key: "suspended", label: "정지 회원" },
];

export default async function AdminMembersPage(
  props: {
    searchParams: Promise<{ tab?: string; q?: string | string[] }>;
  }
) {
  await requireAdmin();
  const searchParams = await props.searchParams;
  const db = getDb();
  const tab: Tab = TABS.find((t) => t.key === searchParams.tab)?.key ?? "all";
  const query = searchText(searchParams.q);

  const allMembers = db.profiles
    .filter((p) => (p.role === "creator" || p.role === "buyer") && matches(query, p.name, p.nickname, p.email, p.phone, p.referral_code))
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const filtered = allMembers.filter((m) => {
    if (tab === "all")        return true;
    if (tab === "suspended")  return m.status === "suspended";
    return m.role === tab;
  });

  const counts = {
    all:        allMembers.length,
    creator:    allMembers.filter((m) => m.role === "creator").length,
    buyer:      allMembers.filter((m) => m.role === "buyer").length,
    suspended:  allMembers.filter((m) => m.status === "suspended").length,
  };

  return (
    <div className="space-y-6">
      <PageHeader title="회원 관리" description="회원 조회, 상태 변경, 상세 정보 확인" />

      <AdminFilters label="회원 유형" options={TABS.map(({ key, label }) => ({
        label, count: counts[key], active: tab === key, href: `/admin/members?${new URLSearchParams({ tab: key, ...(query && { q: query }) })}`,
      }))} />
      <AdminSearch path="/admin/members" query={query} placeholder="이름, 이메일, 연락처, 추천코드" keep={{ tab }} />

      {/* 회원 목록 */}
      {filtered.length === 0 ? (
        <EmptyState title={query ? `"${query}" 검색 결과가 없습니다` : "해당 회원이 없습니다"} />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-gray-200 bg-white">
          <div className="overflow-x-auto">
            <table className="ws-members w-full text-sm">
              <thead className="bg-gray-50 text-left text-xs font-bold text-gray-500">
                <tr>
                  <th className="px-4 py-3">회원</th>
                  <th className="px-4 py-3">역할</th>
                  <th className="px-4 py-3">추천코드</th>
                  <th className="px-4 py-3">추천인</th>
                  <th className="px-4 py-3">가입일</th>
                  <th className="px-4 py-3">상태</th>
                  <th className="px-4 py-3">관리</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-gray-50/50">
                    <td className="px-4 py-3">
                      <Link href={`/admin/members/${m.id}`} className="group flex items-center gap-2.5">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-rose-500 to-accent-600 text-xs font-bold text-white">
                          {m.name.slice(0, 1)}
                        </div>
                        <div>
                          <div className="font-semibold text-gray-900 group-hover:text-accent-600">{m.name}</div>
                          <div className="text-xs text-gray-500 break-all">{m.email}</div>
                        </div>
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-gray-600">
                      {ROLE_LABELS[m.role]}

                    </td>
                    <td data-label="추천코드" className="px-4 py-3 font-mono text-xs text-gray-500">{m.referral_code}</td>
                    <td data-label="추천인" className="px-4 py-3 text-gray-500">{nameOf(db, m.referred_by_user_id) || "-"}</td>
                    <td data-label="가입일" className="px-4 py-3 text-xs text-gray-500">{formatDate(m.created_at)}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${toneClass[statusTone(m.status)]}`}>
                        {statusLabel(m.status)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/admin/members/${m.id}`}
                          className="inline-flex min-h-10 items-center rounded-full border border-gray-200 px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50"
                        >
                          상세보기
                        </Link>
                        {m.status !== "active" && (
                          <form action={setMemberStatusAction}>
                            <input type="hidden" name="id" value={m.id} />
                            <input type="hidden" name="status" value="active" />
                            <SubmitButton size="sm" variant="outline">활성</SubmitButton>
                          </form>
                        )}
                        {m.status !== "suspended" && (
                          <ConfirmDialog action={setMemberStatusAction} fields={{ id: m.id, status: "suspended" }}
                            label="정지" title="회원 정지" confirm="정지하기" className="min-h-10 px-3 py-1"
                            description={`${m.name}님은 바로 로그인할 수 없고, 등록한 영상과 방송도 마켓에서 숨겨집니다. 다시 활성화하면 원래대로 돌아옵니다.`} />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
