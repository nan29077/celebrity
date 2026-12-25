"use client";

import { useState } from "react";
import Link from "next/link";
import { HistoryTabs, won } from "@/components/service-payment/ui";
import { Badge, EmptyState, Table, Td } from "@/components/ui";
import { formatPoint } from "@/lib/money";
import type { BadgeTone } from "@/lib/labels";

export interface ChargeRow { id: string; date: string; method: string; gift: boolean; amount: number; status: string; tone: BadgeTone; note: string; resume: boolean }
export interface PointRow { id: string; date: string; memo: string; amount: number; balance: number }

export function PointHistory({ charges, points }: { charges: ChargeRow[]; points: PointRow[] }) {
  const [tab, setTab] = useState<"charges" | "points">("charges");
  const [shown, setShown] = useState(10);
  const total = tab === "charges" ? charges.length : points.length;
  return (
    <section>
      <HistoryTabs
        value={tab}
        onChange={next => { setTab(next); setShown(10); }}
        tabs={[
          { key: "charges", label: "충전 내역", count: charges.length },
          { key: "points", label: "포인트 내역", count: points.length },
        ]}
      />
      <div className="[&>div]:rounded-t-none sm:[&>div]:rounded-tr-2xl">
        {total === 0 ? <EmptyState title={tab === "charges" ? "충전 내역이 없습니다." : "포인트 내역이 없습니다."} /> : tab === "charges" ? (
          <Table columns={["충전일시", "충전방법", "충전 금액", "상태", "비고"]}>
            {charges.slice(0, shown).map(row => (
              <tr key={row.id}>
                <Td>{row.date}</Td>
                <Td><Badge tone={row.gift ? "green" : "blue"}>{row.method}</Badge></Td>
                <Td className="font-semibold text-gray-900">{won(row.amount)}</Td>
                <Td><Badge tone={row.tone}>{row.status}</Badge></Td>
                <Td className="text-xs">{row.resume ?
                  <Link className="inline-flex min-h-11 items-center font-bold text-accent-700 underline" href={`/payment/${row.id}?next=/buyer/points`}>결제 이어가기</Link> : row.note}</Td>
              </tr>
            ))}
          </Table>
        ) : (
          <Table columns={["일시", "내용", "변동", "잔액"]}>
            {points.slice(0, shown).map(row => (
              <tr key={row.id}>
                <Td>{row.date}</Td>
                <Td className="whitespace-normal font-semibold text-gray-900">{row.memo}</Td>
                <Td className={row.amount > 0 ? "font-bold text-accent-700" : "font-bold text-gray-900"}>{row.amount > 0 ? "+" : ""}{formatPoint(row.amount)}</Td>
                <Td>{formatPoint(row.balance)}</Td>
              </tr>
            ))}
          </Table>
        )}
      </div>
      {total > shown && (
        <div className="mt-3 text-center">
          <button type="button" onClick={() => setShown(n => n + 10)} className="min-h-11 rounded-full border border-gray-200 bg-white px-5 text-sm font-semibold text-gray-600 hover:bg-accent-50">더보기</button>
        </div>
      )}
    </section>
  );
}
