"use client";

import Link from "next/link";
import { useActionState, useEffect, useState } from "react";
import { FormMessage, SubmitButton, initialActionState, keepInput } from "@/components/form";
import { MediaImage } from "@/components/media-image";
import { Input, Label, Select } from "@/components/ui";
import { buyLiveProductAction } from "@/lib/actions/order-actions";
import { shippingFee } from "@/lib/commerce";
import type { LiveBroadcast, Product } from "@/lib/schema";

export interface LiveBuyer {
  name: string;
  phone: string;
  points: number;
}

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

/** 방송 상품 구매. 구매자 포인트로 결제한다. */
export function LivePurchase({ broadcast, product, isLoggedIn, buyer, onClose }: {
  broadcast: LiveBroadcast;
  product: Product;
  isLoggedIn: boolean;
  buyer: LiveBuyer | null;
  onClose: () => void;
}) {
  const [state, action] = useActionState(buyLiveProductAction, initialActionState);
  const [quantity, setQuantity] = useState(1);
  const [requestId] = useState(() => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join(""));
  const amount = product.price * quantity;
  const shipping = shippingFee(product, amount);
  const total = amount + shipping;

  useEffect(() => {
    const close = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [onClose]);

  function body() {
    if (state.ok) return (
      <div className="py-4 text-center">
        <p className="text-lg font-bold text-gray-900">주문을 마쳤습니다</p>
        <p className="mt-1 text-sm text-gray-500">배송 상태는 상품 주문 내역에서 확인할 수 있습니다.</p>
        <Link href="/buyer/orders" className={button}>주문 내역 보기</Link>
      </div>
    );
    if (product.stock <= 0) return <p className="py-4 text-center text-sm text-gray-600">품절된 상품입니다.</p>;
    if (broadcast.status !== "live") return (
      <p className="py-4 text-center text-sm text-gray-600">{broadcast.status === "ended" ? "방송이 끝나 구매할 수 없습니다." : "방송이 시작되면 구매할 수 있습니다."}</p>
    );
    if (!isLoggedIn) return (
      <>
        <p className="text-sm text-gray-500">구매하려면 구매자 계정으로 로그인하세요.</p>
        <Link href="/login" className={button}>로그인하러 가기</Link>
        <Link href="/signup/buyer" className="mt-2 block w-full rounded-xl border border-gray-200 py-3 text-center text-sm font-semibold text-gray-600 transition hover:bg-gray-50">구매자 회원가입</Link>
      </>
    );
    if (!buyer) return <p className="py-4 text-center text-sm text-gray-600">상품은 구매자 계정으로만 살 수 있습니다.</p>;
    return (
      <form action={action} ref={keepInput} className="space-y-3">
        <input type="hidden" name="broadcastId" value={broadcast.id} />
        <input type="hidden" name="productId" value={product.id} />
        <input type="hidden" name="requestId" value={requestId} />
        <input type="hidden" name="total" value={total} />
        {product.options.map((option) => (
          <div key={option.name}>
            <Label htmlFor={`option-${option.name}`} required>{option.name}</Label>
            <Select id={`option-${option.name}`} name="option" defaultValue="" required>
              <option value="" disabled>선택하세요</option>
              {option.values.map((value) => <option key={value}>{value}</option>)}
            </Select>
          </div>
        ))}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <Label htmlFor="quantity" required>수량</Label>
            <Input id="quantity" name="quantity" type="number" min={1} max={Math.min(99, product.stock)} defaultValue={1} required
              onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value)) || 1))} />
          </div>
          <div>
            <Label htmlFor="zipcode" required>우편번호</Label>
            <Input id="zipcode" name="zipcode" inputMode="numeric" pattern="\d{5}" maxLength={5} placeholder="5자리" autoComplete="postal-code" required />
          </div>
          <div>
            <Label htmlFor="name" required>받는 분</Label>
            <Input id="name" name="name" defaultValue={buyer.name} maxLength={40} autoComplete="name" required />
          </div>
          <div>
            <Label htmlFor="phone" required>연락처</Label>
            <Input id="phone" name="phone" type="tel" defaultValue={buyer.phone} maxLength={14} placeholder="010-0000-0000" autoComplete="tel" required />
          </div>
        </div>
        <div>
          <Label htmlFor="address" required>주소</Label>
          <Input id="address" name="address" maxLength={200} placeholder="상세 주소까지 입력하세요" autoComplete="street-address" required />
        </div>
        <div>
          <Label htmlFor="memo">배송 메모</Label>
          <Input id="memo" name="memo" maxLength={100} placeholder="선택 입력" />
        </div>
        <dl className="space-y-1 rounded-xl bg-gray-50 p-3 text-sm text-gray-600">
          <div className="flex justify-between"><dt>상품 금액</dt><dd>{won(amount)}</dd></div>
          <div className="flex justify-between"><dt>배송비</dt><dd>{shipping ? won(shipping) : "무료"}</dd></div>
          <div className="flex justify-between font-bold text-gray-900"><dt>결제할 포인트</dt><dd>{total.toLocaleString("ko-KR")}P</dd></div>
          <div className="flex justify-between text-xs"><dt>보유 포인트</dt><dd>{buyer.points.toLocaleString("ko-KR")}P</dd></div>
        </dl>
        <FormMessage state={state} />
        {buyer.points < total
          ? <Link href="/buyer/points" className={button}>포인트 충전하기</Link>
          : <SubmitButton className="w-full" size="lg">구매하기</SubmitButton>}
      </form>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label="상품 구매" onClick={(e) => e.stopPropagation()}
        className="flex max-h-full w-full max-w-md flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        <div className="overflow-y-auto p-5">
          <div className="mb-4 flex gap-4">
            <MediaImage product src={product.main_image_url} alt={product.name} className="h-20 w-20 shrink-0 rounded-xl object-cover" />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold leading-snug text-gray-900">{product.name}</p>
              <p className="mt-1 line-clamp-2 text-xs text-gray-500">{product.summary}</p>
              <p className="mt-2">
                {product.retail_price > product.price && <span className="mr-1 text-xs text-gray-500 line-through">{won(product.retail_price)}</span>}
                <span className="text-base font-extrabold text-accent-600">{won(product.price)}</span>
              </p>
            </div>
          </div>
          {body()}
        </div>
        <button type="button" onClick={onClose} className="shrink-0 border-t border-gray-100 py-3 text-sm text-gray-500 transition hover:text-gray-700">닫기</button>
      </div>
    </div>
  );
}

const button = "mt-4 block w-full rounded-xl bg-accent-600 py-3 text-center text-sm font-bold text-white transition hover:bg-accent-700";
