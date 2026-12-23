"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { CircleCheck, ShoppingBag } from "lucide-react";
import { Dialog } from "@/components/ui/dialog";
import { OpenVideoButton } from "@/components/open-video-button";
import { purchaseMarketAction } from "@/lib/actions/shorts-market-actions";
import type { MarketKind } from "@/lib/market-purchase";
import type { Role } from "@/lib/schema";

const won = (n: number) => n.toLocaleString("ko-KR") + "원";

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
export function PurchaseButton({ item, role, own, manageHref, purchaseId, discount }: {
  item: PurchaseItem;
  role: Role | null;
  own: boolean;
  manageHref: string;
  purchaseId: string | null;
  /** 구매자의 할인 잔액 */
  discount: number;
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
      {open && <PurchaseDialog item={item} role={role} purchaseId={purchaseId} discount={Math.min(discount, item.price)} onClose={() => setOpen(false)} />}
    </>
  );
}

function PurchaseDialog({ item, role, purchaseId, discount, onClose }: {
  item: PurchaseItem; role: Role | null; purchaseId: string | null; discount: number; onClose: () => void;
}) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function handlePurchase() {
    startTransition(async () => {
      const result = await purchaseMarketAction(item.kind, item.id);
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
      <dl className="mt-4 space-y-2 text-sm text-gray-600">
        {discount > 0 && <>
          <div className="flex justify-between"><dt>판매가</dt><dd>{won(item.price)}</dd></div>
          <div className="flex justify-between"><dt>할인 잔액 사용</dt><dd>-{won(discount)}</dd></div>
        </>}
        <div className="flex flex-wrap items-center justify-between">
          <dt>결제 금액</dt>
          <dd className="text-2xl font-extrabold text-accent-700">{won(item.price - discount)}</dd>
        </div>
      </dl>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
      {error && role === "buyer" && <Link href="/buyer/points" className="inline-block py-2 text-sm font-semibold text-accent-700">포인트 충전하기</Link>}
      <div className="mt-5 flex gap-2">
        <button onClick={onClose} className="flex-1 rounded-full border border-gray-200 font-medium text-gray-600">취소</button>
        <button onClick={handlePurchase} disabled={pending} className="brand-primary flex-1 disabled:opacity-60">
          {pending ? "처리 중..." : "결제하기"}
        </button>
      </div>
    </Dialog>
  );
}
