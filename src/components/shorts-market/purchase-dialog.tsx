"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck, ShoppingBag } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { OpenVideoButton } from "@/components/open-video-button";
import { purchaseMarketAction } from "@/lib/actions/shorts-market-actions";
import { marketQuote, type MarketBalance } from "@/lib/market-checkout";
import { usePaymentReview } from "@/components/payment-review";
import type { MarketKind } from "@/lib/market-purchase";
import { formatKRW, formatPoint } from "@/lib/money";
import type { Role } from "@/lib/schema";

export interface PurchaseItem {
  kind: MarketKind;
  id: string;
  title: string;
  description: string;
  price: number;
  /** 원본이 내려받는 파일인지. 아니면 새 창에서 주소를 연다. */
  file: boolean;
  /** 원본이 준비되어 살 수 있는지 */
  ready: boolean;
}

/** 숏폼과 독점 영상의 구매 버튼과 결제 창 */
export function PurchaseButton({ item, role, own, manageHref, purchaseId, balance }: {
  item: PurchaseItem;
  role: Role | null;
  own: boolean;
  manageHref: string;
  purchaseId: string | null;
  balance: MarketBalance | null;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {purchaseId ? <OpenVideoButton id={purchaseId} available file={item.file} className="brand-primary" />
        : own ? <Link href={manageHref} className="brand-primary">판매 관리</Link>
        : !item.ready ? <span className="rounded-full bg-gray-100 px-5 py-3 text-sm font-semibold text-gray-600">원본 준비 중</span>
        : role ? (
          <button type="button" aria-haspopup="dialog" onClick={() => setOpen(true)} className="brand-primary">
            <ShoppingBag size={17} />구매하기
          </button>
        ) : <Link href="/login" className="brand-primary">로그인하고 구매하기</Link>}
      {open && <PurchaseDialog item={item} role={role} purchaseId={purchaseId} balance={balance} onClose={() => setOpen(false)} />}
    </>
  );
}

function PurchaseDialog({ item, role, purchaseId, balance, onClose }: {
  item: PurchaseItem; role: Role | null; purchaseId: string | null; balance: MarketBalance | null; onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [useDiscount, setUseDiscount] = useState(false);
  const direct = usePaymentReview() && item.price > 0;
  const quote = !direct && balance ? marketQuote(item.price, balance, useDiscount) : null;
  const shortfall = quote && quote.remaining < 0;
  const payLabel = direct ? "결제 수단 선택" : !quote ? "결제하기" : quote.points > 0 ? formatPoint(quote.points) + "로 결제하기" : "전액 할인으로 구매하기";

  function handlePurchase() {
    startTransition(async () => {
      const result = await purchaseMarketAction(item.kind, item.id, quote, item.price);
      setError(result.ok ? null : result.message ?? "구매에 실패했습니다.");
    });
  }

  if (purchaseId) {
    return (
      <Dialog className="sm:max-w-md" label="구매 완료" onClose={onClose}>
        <div className="flex flex-col items-center gap-4 py-3 text-center">
          <CircleCheck size={48} className="text-accent-600" />
          <p className="break-keep text-sm text-gray-600" role="status">
            {item.file ? "아래 버튼으로 원본 파일을 받으세요." : "아래 버튼으로 원본 영상을 여세요."} 구매한 영상은 내 계정에도 보관됩니다.
          </p>
          <OpenVideoButton id={purchaseId} available file={item.file} className="brand-primary" />
          {role === "buyer" && <Link href="/buyer/purchases" className="py-2 text-sm font-semibold text-accent-700">구매한 영상 보기</Link>}
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog className="sm:max-w-md" label="구매하기" onClose={onClose}>
      <div className="rounded-2xl bg-gray-50 p-4">
        <p className="font-bold">{item.title}</p>
        <p className="mt-1 line-clamp-3 text-sm text-gray-600">{item.description}</p>
        <p className="mt-2 text-sm font-semibold">{item.file ? "구매하면 원본 영상 파일을 내려받을 수 있습니다." : "구매하면 원본 영상 주소를 열 수 있습니다."}</p>
        {item.kind === "video" && <p className="mt-1 text-sm text-gray-600">한 명에게만 판매하는 영상이라 구매하면 바로 판매가 끝납니다.</p>}
      </div>
      {balance && quote && (
        <div className="mt-4 border-b border-gray-100 pb-3 text-sm text-gray-600">
          <div className="flex justify-between"><span>판매가</span><span>{formatKRW(item.price)}</span></div>
          {balance.discount_balance > 0 && item.price > 0 && (
            <label className="mt-1 flex min-h-10 cursor-pointer items-center gap-2">
              <input type="checkbox" className="size-4 accent-accent-600" disabled={pending} checked={useDiscount}
                onChange={e => { setUseDiscount(e.target.checked); setError(null); }} />
              보유 할인 적용
              <span className="ml-auto text-xs">{useDiscount ? "−" + formatKRW(quote.discount) : formatKRW(Math.min(item.price, balance.discount_balance)) + " 가능"}</span>
            </label>
          )}
        </div>
      )}
      <dl className="mt-3 space-y-1.5 text-sm text-gray-600 tabular-nums" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between">
          <dt className="font-semibold text-gray-900">결제 금액</dt>
          <dd className="text-2xl font-extrabold text-accent-700">{quote ? formatPoint(quote.points) : formatKRW(item.price)}</dd>
        </div>
        {balance && quote && <>
          <div className="flex justify-between text-xs text-gray-500">
            <dt>현재 잔여 포인트</dt><dd>{formatPoint(balance.point_balance)}</dd>
          </div>
          {shortfall ? (
            <div className="flex justify-between text-xs font-semibold text-accent-700">
              <dt>부족한 포인트</dt><dd>{formatPoint(-quote.remaining)}</dd>
            </div>
          ) : (
            <div className="flex justify-between text-xs text-gray-500">
              <dt>결제 후 잔여 포인트</dt><dd>{formatPoint(quote.remaining)}</dd>
            </div>
          )}
        </>}
      </dl>
      {direct && <p className="mt-2 text-sm text-gray-600">가상계좌 또는 상품권으로 결제합니다. PG 심사용으로 실제 금액은 청구되지 않습니다.</p>}
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      <div className="mt-5 flex gap-2">
        <button onClick={onClose} className="w-1/3 rounded-full border border-gray-200 font-medium text-gray-600">취소</button>
        {shortfall ? (
          <Link href="/buyer/points" className="brand-primary">포인트 충전하기</Link>
        ) : (
          <button onClick={handlePurchase} disabled={pending} className="brand-primary disabled:opacity-60">
            {pending ? "처리 중..." : payLabel}
          </button>
        )}
      </div>
    </Dialog>
  );
}
