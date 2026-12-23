import Link from "next/link";

/** 여러 명이 사는 숏폼과 한 명만 사는 독점 영상을 오가는 탭 */
export function MarketTabs({ current }: { current: "shorts" | "videos" }) {
  return (
    <nav className="market-filters" aria-label="마켓 종류">
      <Link href="/shorts-market" aria-current={current === "shorts" || undefined}>숏폼</Link>
      <Link href="/shorts-market/videos" aria-current={current === "videos" || undefined}>독점 영상</Link>
    </nav>
  );
}
