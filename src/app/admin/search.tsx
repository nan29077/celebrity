import Link from "next/link";
import { Search } from "lucide-react";
import { Button, Input } from "@/components/ui";

/** 관리자 목록의 검색칸. keep에 넣은 필터는 검색해도 유지한다. */
export function AdminSearch({ path, query, placeholder, keep = {} }: {
  path: string;
  query: string;
  placeholder: string;
  keep?: Record<string, string>;
}) {
  return (
    <form action={path} role="search" className="flex flex-wrap items-center gap-2">
      {Object.entries(keep).map(([name, value]) => <input key={name} type="hidden" name={name} value={value} />)}
      <Input key={query} name="q" type="search" defaultValue={query} maxLength={100} placeholder={placeholder} aria-label={placeholder} className="min-w-0 flex-1 sm:max-w-sm" />
      <Button type="submit" variant="outline" className="shrink-0"><Search size={16} />검색</Button>
      {query && (
        <Link href={`${path}?${new URLSearchParams(keep)}`} className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-gray-600 underline">
          검색 지우기
        </Link>
      )}
    </form>
  );
}

/** 주소에서 받은 검색어. 같은 이름이 여러 개면 첫 번째만 쓴다. */
export const searchText = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value ?? "").trim().slice(0, 100);

/** 검색어가 항목 중 하나에 들어 있는지 (대소문자 무시) */
export function matches(query: string, ...values: (string | null | undefined)[]): boolean {
  const text = query.toLowerCase();
  return !text || values.some((value) => value?.toLowerCase().includes(text));
}
