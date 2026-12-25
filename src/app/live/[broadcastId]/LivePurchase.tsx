"use client";
import { useBeforeGateway } from "@/components/payment-review";
import { CheckoutConfirmation } from "@/components/checkout-confirmation";
import type { CheckoutDraft } from "@/lib/payment/draft";

import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { Coins, Gift, Landmark } from "lucide-react";
import { SubmitButton, keepInput } from "@/components/form";
import { Dialog } from "@/components/ui/dialog";
import { MediaImage } from "@/components/media-image";
import { Button, Input, Label, Select } from "@/components/ui";
import { buyLiveProductAction, type LiveOrderState } from "@/lib/actions/order-actions";
import { shippingFee } from "@/lib/commerce";
import { formatDateTime } from "@/lib/date";
import { formatKRW as won, formatPoint } from "@/lib/money";
import type { GiftCardBrand } from "@/lib/service-payment/catalog";
import type { Product } from "@/lib/schema";

export interface LiveBuyer {
  name: string;
  phone: string;
  points: number;
  paymentOptions: { bankEnabled: boolean; brands: GiftCardBrand[]; directOnly?: boolean };
}

type Method = "points" | "bank" | "buy" | "pin";

function newRequestId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

function PaymentOptions({ options, method, onSelect, total }: {
  options: LiveBuyer["paymentOptions"];
  method: Method;
  onSelect: (method: Method) => void;
  total: number;
}) {
  const gateway = useBeforeGateway();
  const { bankEnabled, brands } = options;
  const gift = method === "buy" || method === "pin";
  return (
    <fieldset className="min-w-0 space-y-3">
      <legend className="text-sm font-semibold text-gray-700">결제 수단</legend>
      <input type="hidden" name="method" value={method} />
      <div className="flex gap-1 rounded-2xl bg-gray-100 p-1">
        {([
          { key: "points", label: "포인트", Icon: Coins, enabled: !options.directOnly },
          { key: "bank", label: "가상계좌", Icon: Landmark, enabled: bankEnabled },
          { key: "buy", label: "상품권", Icon: Gift, enabled: brands.length > 0 },
        ] as const).map(({ key, label, Icon, enabled }) => enabled && (
          <button key={key} type="button" aria-pressed={key === method || (key === "buy" && gift)}
            onClick={() => onSelect(key === "buy" && gift ? method : key)}
            className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 rounded-xl text-sm font-bold text-gray-600 aria-pressed:bg-white aria-pressed:text-accent-700 aria-pressed:shadow-sm">
            <Icon size={17} aria-hidden />{label}
          </button>
        ))}
      </div>
      {method === "bank" && (
        <p className="break-keep text-sm leading-relaxed text-accent-700">{gateway ? "입금이 확인되면 주문이 완료됩니다." : "테스트용 가상계좌로 입금하면 주문이 완료됩니다. 실제로 송금하지 마세요."}</p>
      )}
      {gift && (
        <>
          <div>
            <Label htmlFor="gift-brand" required>상품권 종류</Label>
            <Select id="gift-brand" name="brand" required>
              {brands.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
            </Select>
          </div>
          <div role="group" aria-label="상품권 결제 방법" className="grid grid-cols-2 gap-2">
            <Button type="button" aria-pressed={method === "buy"} variant={method === "buy" ? "secondary" : "outline"} onClick={() => onSelect("buy")}>상품권 구매</Button>
            <Button type="button" aria-pressed={method === "pin"} variant={method === "pin" ? "secondary" : "outline"} onClick={() => onSelect("pin")}>보유 PIN</Button>
          </div>
          {method === "buy" ? (
            <p className="break-keep text-sm leading-relaxed text-gray-600">{won(total)} 상품권을 구매해 주문에 바로 사용합니다.{!gateway && " 실제 금액은 청구되지 않습니다."}</p>
          ) : (
            <div>
              <Label htmlFor="gift-pin" required>상품권 PIN</Label>
              <Input id="gift-pin" name="pin" autoComplete="off" autoCapitalize="characters" spellCheck={false}
                maxLength={64} pattern="[a-zA-Z0-9](?:[ \-]?[a-zA-Z0-9]){15}" placeholder="영문·숫자 16자리" required aria-describedby="pin-hint" />
              <p id="pin-hint" className="mt-2 break-keep text-sm leading-relaxed text-gray-600">
                <strong className="text-accent-700">{gateway ? "크레비오에서 발급한 PIN을 입력하세요." : "테스트 전용입니다. 실제 PIN은 입력하지 마세요."}</strong>{" "}
                상품권에서 {won(total)}만 차감하고 남은 금액은 다음에 사용할 수 있어요.
              </p>
            </div>
          )}
        </>
      )}
    </fieldset>
  );
}

/** 어디에서 사는 주문인지 */
export interface PurchaseSource {
  field: "broadcastId" | "shortsLinkId";
  id: string;
  /** 지금 살 수 없으면 그 이유 */
  closed?: string;
}

/** 방송과 쇼츠에서 포인트 또는 사용 가능한 결제 수단으로 상품을 구매한다. */
export function LivePurchase({ source, product, isLoggedIn, buyer, onClose }: {
  source: PurchaseSource;
  product: Product;
  isLoggedIn: boolean;
  buyer: LiveBuyer | null;
  onClose: () => void;
}) {
  const [state, action, busy] = useActionState<LiveOrderState, FormData>(buyLiveProductAction, { ok: false, message: "" });
  const options = buyer?.paymentOptions;
  const fallback = options?.directOnly ? (options.bankEnabled ? "bank" : "buy") : "points";
  const [selection, setSelection] = useState<Method>(fallback);
  const [edited, setEdited] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [requestId, setRequestId] = useState(newRequestId);
  const notice = useRef<HTMLParagraphElement>(null);
  const gateway = useBeforeGateway();
  const [dismissed, setDismissed] = useState<CheckoutDraft>();
  const { pending, cancelled } = state;
  const canUseMethod = selection === "points" || (selection === "bank"
    ? buyer?.paymentOptions.bankEnabled : buyer?.paymentOptions.brands.length);
  const method = canUseMethod && !(selection === "points" && options?.directOnly) ? selection : fallback;
  const amount = product.price * quantity;
  const shipping = shippingFee(product, amount);
  const total = amount + shipping;

  // 계좌가 발급된 주문의 ID는 취소·만료 후 새 주문에 재사용하지 않는다.
  useEffect(() => {
    if (pending) setRequestId(newRequestId());
  }, [pending]);
  useEffect(() => {
    notice.current?.scrollIntoView({ block: "nearest" });
  }, [state]);

  function body() {
    if (state.ok && !pending && !cancelled && !state.gateway) return (
      <div className="py-4 text-center">
        <p className="text-lg font-bold text-gray-900">주문을 마쳤습니다</p>
        <p className="mt-1 text-sm text-gray-500">배송 상태는 상품 주문 내역에서 확인할 수 있습니다.</p>
        <Link href="/buyer/orders" className={button}>주문 내역 보기</Link>
      </div>
    );
    if (product.stock <= 0) return <p className="py-4 text-center text-sm text-gray-600">품절된 상품입니다.</p>;
    if (source.closed) return <p className="py-4 text-center text-sm text-gray-600">{source.closed}</p>;
    if (!isLoggedIn) return (
      <>
        <p className="text-sm text-gray-500">구매하려면 구매자 계정으로 로그인하세요.</p>
        <Link href="/login" className={button}>로그인하러 가기</Link>
        <Link href="/signup/buyer" className="mt-2 block w-full rounded-xl border border-gray-200 py-3 text-center text-sm font-semibold text-gray-600 transition hover:bg-gray-50">구매자 회원가입</Link>
      </>
    );
    if (!buyer) return <p className="py-4 text-center text-sm text-gray-600">상품은 구매자 계정으로만 살 수 있습니다.</p>;
    if (options?.directOnly && !options.bankEnabled && !options.brands.length) return <p>현재 이용할 수 있는 결제 수단이 없습니다.</p>;
    return (
      <form action={action} ref={keepInput} aria-busy={busy} onChange={() => setEdited(true)} onSubmit={() => setEdited(false)}>
        <fieldset disabled={busy || !!pending} className="min-w-0 space-y-3">
          <input type="hidden" name={source.field} value={source.id} />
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
            <div className="col-span-2 min-[430px]:col-span-1">
              <Label htmlFor="name" required>받는 분</Label>
              <Input id="name" name="name" defaultValue={buyer.name} maxLength={40} autoComplete="name" required />
            </div>
            <div className="col-span-2 min-[430px]:col-span-1">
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
          <PaymentOptions options={buyer.paymentOptions} method={method} total={total}
            onSelect={next => { setSelection(next); setEdited(true); }} />
          <dl className="space-y-1 rounded-xl bg-gray-50 p-3 text-sm tabular-nums text-gray-600">
            <div className="flex justify-between"><dt>상품 금액</dt><dd>{won(amount)}</dd></div>
            <div className="flex justify-between"><dt>배송비</dt><dd>{shipping ? won(shipping) : "무료"}</dd></div>
            <div className="flex justify-between font-bold text-gray-900" aria-live="polite">
              <dt>{method === "points" ? "결제할 포인트" : "총 결제 금액"}</dt>
              <dd>{method === "points" ? formatPoint(total) : won(total)}</dd>
            </div>
            {method === "points" && <div className="flex justify-between text-xs"><dt>보유 포인트</dt><dd>{formatPoint(buyer.points)}</dd></div>}
          </dl>
          {!state.gateway && !busy && !edited && !pending && state.message && (
            <p ref={notice} role={cancelled ? "status" : "alert"}
              className={`scroll-my-20 rounded-xl p-3 text-sm ${cancelled ? "bg-accent-50 text-accent-700" : "bg-red-50 text-red-700"}`}>
              {state.message}
            </p>
          )}
          {method === "points" && buyer.points < total
            ? <Link href="/buyer/points" className={button}>포인트 충전하기</Link>
            : <SubmitButton className="w-full" size="lg">
                {method === "bank" ? (gateway ? "가상계좌 결제하기" : "가상계좌 발급하기") : method === "buy" ? "상품권 구매 후 결제" : method === "pin" ? "보유 상품권으로 결제" : "구매하기"}
              </SubmitButton>}
        </fieldset>
      </form>
    );
  }

  return (
    <Dialog className="sm:max-w-md" label="상품 구매" onClose={onClose}>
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
      {state.gateway && state.gateway !== dismissed && <CheckoutConfirmation draft={state.gateway} onClose={() => setDismissed(state.gateway)} />}
      {pending && (
        <form action={action} aria-busy={busy} className="space-y-3">
          <input type="hidden" name="paymentId" value={pending.id} />
          <p ref={notice} role="status" className="scroll-my-20 text-lg font-bold">가상계좌 입금 대기</p>
          <p className="break-keep text-sm font-semibold text-accent-700">테스트용 계좌입니다. 실제로 송금하지 마세요.</p>
          <dl className="space-y-2 rounded-xl bg-gray-50 p-4 text-sm">
            {[
              ["입금 금액", won(pending.amount)],
              ["은행", pending.bank],
              ["계좌번호", pending.account],
              ["예금주", pending.holder],
              ["입금 기한", formatDateTime(pending.dueDate, { dateStyle: "medium", timeStyle: "short" })],
            ].map(([label, value]) => (
              <div className="grid grid-cols-[auto_minmax(0,1fr)] gap-3" key={label}>
                <dt className="text-gray-600">{label}</dt>
                <dd className="text-right font-semibold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          {!state.ok && <p role="alert" className="text-sm text-red-700">{state.message}</p>}
          <Button type="submit" name="method" value="confirm" className="w-full" size="lg" disabled={busy}>테스트 입금 완료</Button>
          <Button type="submit" name="method" value="cancel" className="w-full" variant="outline" disabled={busy}>발급 취소</Button>
          <Link href="/buyer/orders" className="flex min-h-11 items-center justify-center text-sm font-semibold text-accent-700">상품 주문 내역에서 계속하기</Link>
        </form>
      )}
      <div hidden={!!pending}>{body()}</div>
    </Dialog>
  );
}

const button = "brand-primary mt-4 w-full";
