"use client";
import { useBeforeGateway } from "@/components/payment-review";
import { CheckoutConfirmation } from "@/components/checkout-confirmation";
import type { CheckoutDraft } from "@/lib/payment/draft";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { GiftBrandSelect, GiftPinForm, Ico, InfoList, MethodTabs, won } from "@/components/service-payment/ui";
import { Button } from "@/components/ui";
import { membershipPaymentAction } from "@/lib/actions/membership-actions";
import { cn } from "@/lib/cn";
import { formatStamp } from "@/lib/date";
import type { GiftView, MembershipDeposit } from "@/lib/payment/membership";
import type { GiftCardBrand } from "@/lib/service-payment/catalog";

/** 금액이 정해진 결제에 공통으로 쓰는 가상계좌와 상품권 화면. */
export function MembershipCheckout({ paymentId, amount, orderName, bankEnabled, brands, deposit }: {
  paymentId: string;
  amount: number;
  orderName: string;
  bankEnabled: boolean;
  brands: GiftCardBrand[];
  deposit: MembershipDeposit | null;
}) {
  const gateway = useBeforeGateway();
  const [draft, setDraft] = useState<CheckoutDraft>();
  const router = useRouter();
  const [mode, setMode] = useState<"bank" | "gift">(bankEnabled ? "bank" : "gift");
  const [brand, setBrand] = useState(brands[0]?.key ?? "");
  const [pin, setPin] = useState("");
  const [gifts, setGifts] = useState<(GiftView & { code: string })[]>([]);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, start] = useTransition();
  const covered = gifts.reduce((sum, g) => sum + g.balance, 0);
  const short = Math.max(0, amount - covered);

  function send(input: Parameters<typeof membershipPaymentAction>[0]) {
    setNotice(null);
    start(async () => {
      try {
        const result = await membershipPaymentAction(input);
        if (result.gateway) { setDraft(result.gateway); return; }
        setNotice({ ok: result.ok, text: result.message });
        if (result.gift && input.method === "check") {
          const gift = { ...result.gift, code: input.pin };
          setGifts((list) => (list.some((g) => g.id === gift.id) ? list : [...list, gift]));
          setPin("");
        }
      } catch {
        setNotice({ ok: false, text: "처리 결과를 확인하지 못했습니다. 화면을 새로고침해 확인해 주세요." });
      }
      router.refresh();
    });
  }

  return (
    <fieldset disabled={busy} aria-busy={busy} className="min-w-0 space-y-4">
      <div className="rounded-2xl bg-accent-50 p-4">
        <span className="rounded-full bg-white px-2.5 py-1 text-xs font-bold text-accent-700">{gateway ? "결제 금액" : "테스트 결제 · 실제 청구 없음"}</span>
        <p className="mt-3 text-sm font-semibold text-gray-700">{orderName}</p>
        <p className="text-3xl font-extrabold tabular-nums text-accent-700">{won(amount)}</p>
      </div>
      <MethodTabs
        label="결제 방법"
        value={mode}
        onChange={(next) => { setMode(next); setNotice(null); }}
        compact
        tabs={[
          { key: "bank", title: "가상계좌 결제", desc: gateway ? "전용 계좌로 입금" : "실제 송금 금지", icon: Ico.Card, disabled: !bankEnabled },
          { key: "gift", title: "상품권 결제", desc: "구매 또는 PIN 등록", icon: Ico.Gift, disabled: !brands.length },
        ]}
      />
      {mode === "bank" ? (
        <>
          {deposit && !gateway ? (
            <>
              <dl className="space-y-3 rounded-2xl border border-gray-200 p-4 text-sm">
                {[["은행", deposit.bank], ["계좌번호", deposit.account], ["예금주", deposit.holder], ["입금 기한", formatStamp(deposit.dueDate)]].map(([label, value]) => (
                  <div key={label} className="flex justify-between gap-3"><dt className="shrink-0 text-gray-600">{label}</dt><dd className="break-all text-right font-bold tabular-nums">{value}</dd></div>
                ))}
              </dl>
              <div className="grid grid-cols-[1fr_2fr] gap-2">
                <Button type="button" variant="outline" className="px-2" onClick={() => send({ method: "cancel", paymentId })}>발급 취소</Button>
                <Button type="button" onClick={() => send({ method: "confirm", paymentId })}>테스트 입금 완료</Button>
              </div>
            </>
          ) : <Button type="button" size="lg" className="w-full" onClick={() => send({ method: "bank", paymentId })}>{gateway ? "가상계좌 결제하기" : "가상계좌 발급하기"}</Button>}
          <InfoList items={gateway ? ["결제 금액과 주문 내용을 확인해 주세요.", "가상계좌 입금이 확인되면 결제가 완료됩니다."] : ["테스트 전용 계좌입니다. 실제로 송금하지 마세요.", "테스트 입금을 완료하면 결제가 바로 끝납니다."]} />
        </>
      ) : (
        <>
          <section className="space-y-3 rounded-2xl border border-gray-200 p-4">
            <h2 className="font-extrabold">상품권 구매</h2>
            <GiftBrandSelect brands={brands} value={brand} onChange={setBrand} />
            <Button type="button" size="lg" className="w-full" onClick={() => send({ method: "buy", paymentId, brand })}>
              <Ico.Cart size={20} /> 상품권 구매하고 결제
            </Button>
            <p className="text-[13px] text-gray-600">{gateway ? `선택한 상품권으로 ${won(amount)} 결제 정보를 확인합니다.` : <>실제 결제 없이 {won(amount)} 상품권을 테스트로 구매해 바로 사용합니다.</>}</p>
          </section>
          <section className="space-y-3 rounded-2xl border border-gray-200 p-4">
            <h2 className="font-extrabold">상품권 사용하기</h2>
            <GiftPinForm
              pin={pin}
              onPinChange={(next) => { setPin(next); setNotice(null); }}
              onSubmit={() => send({ method: "check", paymentId, pin })}
              disabled={busy}
              stacked
              submitLabel="상품권 추가"
              notes={[
                <strong key="test" className="text-accent-700">{gateway ? "크레비오에서 발급한 PIN을 입력하세요." : "관리자가 발행한 테스트 PIN만 입력하세요."}</strong>,
                "여러 장을 함께 쓸 수 있고, 남은 금액은 상품권에 그대로 남습니다.",
              ]}
            />
            {gifts.length > 0 && (
              <>
                <ul className="space-y-2">
                  {gifts.map((g) => (
                    <li key={g.id} className="flex items-center gap-2 rounded-xl bg-accent-50 py-1 pl-3 text-sm">
                      <span className="min-w-0 flex-1 font-semibold">{g.label}<span className="block text-xs text-gray-500">{g.pin}</span></span>
                      <strong className="tabular-nums">{won(g.balance)}</strong>
                      <button type="button" aria-label={`${g.label} 빼기`} className="grid size-11 place-items-center text-gray-500 hover:text-accent-700" onClick={() => setGifts((list) => list.filter((x) => x.id !== g.id))}><Ico.X size={16} /></button>
                    </li>
                  ))}
                </ul>
                <Button type="button" size="lg" className="w-full" disabled={short > 0} onClick={() => send({ method: "pins", paymentId, pins: gifts.map((g) => g.code) })}>
                  {short > 0 ? `${won(short)} 부족` : "상품권으로 결제"}
                </Button>
              </>
            )}
          </section>
        </>
      )}
      {draft && <CheckoutConfirmation draft={draft} onClose={() => setDraft(undefined)} />}
      {busy && <p role="status" className="text-center text-sm text-gray-600">처리 중입니다.</p>}
      {notice && <p role={notice.ok ? "status" : "alert"} className={cn("rounded-xl p-3 text-sm font-semibold", notice.ok ? "bg-accent-50 text-accent-700" : "bg-red-50 text-red-700")}>{notice.text}</p>}
    </fieldset>
  );
}
