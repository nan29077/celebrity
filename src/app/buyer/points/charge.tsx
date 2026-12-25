"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { GiftBrandSelect, GiftPinForm, Ico, InfoList, MethodTabs, StepHeader } from "@/components/service-payment/ui";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, RotateCcw } from "lucide-react";
import { Button, Card, Input } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { pointChargeAction } from "@/lib/actions/point-charge-actions";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/date";
import { formatKRW, formatPoint } from "@/lib/money";
import type { getPointChargeOptions, PendingCharge } from "@/lib/payment/point-charge";
import { normalizePin } from "@/lib/service-payment/catalog";
import { useBeforeGateway } from "@/components/payment-review";
import { CheckoutConfirmation } from "@/components/checkout-confirmation";
import type { CheckoutDraft } from "@/lib/payment/draft";

type Options = ReturnType<typeof getPointChargeOptions>;
type Command = Parameters<typeof pointChargeAction>[0];
type Mode = "bank" | "gift";
type Notice = { text: string; error?: boolean };

const ADD_AMOUNTS = [50_000, 100_000, 300_000, 500_000];
const MAX_AMOUNT = 100_000_000;

function parseAmount(value: string) {
  if (!value) return 0;
  const text = value.trim();
  return /^(?:\d+|\d{1,3}(?:,\d{3})+)$/.test(text) ? Number(text.replace(/,/g, "")) : NaN;
}

function validAmount(amount: number) {
  return Number.isSafeInteger(amount) && amount >= 1000 && amount <= MAX_AMOUNT;
}

function newRequestId() {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // 휴대폰에서 개발 서버의 로컬 IP로 접속하면 randomUUID를 지원하지 않을 수 있다.
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, "0")).join("");
}

function AmountForm({ buy, value, onChange, onSubmit }: {
  buy: boolean;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const gateway = useBeforeGateway();
  const amount = parseAmount(value);
  const invalid = value !== "" && !validAmount(amount);
  return (
    <form onSubmit={event => {
      event.preventDefault();
      if (validAmount(amount)) onSubmit();
    }}>
      <h3 className="mb-2 text-sm font-bold">{buy ? "구매 금액 선택" : "충전 금액 선택"}</h3>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {ADD_AMOUNTS.map(add => (
          <Button
            key={add}
            type="button"
            variant="outline"
            className="rounded-xl px-1 text-[13px] tabular-nums hover:border-accent-300 hover:text-accent-700"
            disabled={!Number.isFinite(amount) || amount + add > MAX_AMOUNT}
            onClick={() => onChange(String(amount + add))}
          >
            + {formatKRW(add)}
          </Button>
        ))}
      </div>
      <p className="mt-2 text-xs leading-relaxed text-gray-600">버튼을 누를 때마다 선택한 금액이 더해집니다.</p>
      <div className="mt-4 grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
        <label className="text-sm font-semibold" htmlFor="charge-amount">직접 입력(원)</label>
        <Input
          id="charge-amount"
          inputMode="numeric"
          autoComplete="off"
          placeholder="1천 원~1억 원"
          className="text-right tabular-nums"
          aria-invalid={invalid}
          value={value}
          onChange={event => onChange(event.target.value)}
        />
      </div>
      {invalid && <p role="alert" className="mt-2 text-sm text-red-700">1,000원 이상 1억 원 이하의 정수를 입력해 주세요.</p>}
      <div className="mt-4 rounded-2xl bg-accent-50 px-4 pb-3 pt-1">
        <div className="flex items-center justify-between gap-2">
          <span className="text-sm font-semibold">{buy ? "총 구매 금액" : "총 결제 금액"}</span>
          <button type="button" onClick={() => onChange("")} className="flex min-h-11 items-center gap-1 text-xs font-medium text-gray-600">
            <RotateCcw size={14} /> 초기화
          </button>
        </div>
        <output className="block text-right text-2xl font-extrabold tabular-nums text-accent-700">
          {amount > MAX_AMOUNT ? "한도 초과" : Number.isNaN(amount) ? "—" : formatKRW(amount)}
        </output>
      </div>
      <Button type="submit" className="mt-5 w-full" size="lg" disabled={!validAmount(amount)}>
        {buy ? <><Ico.Cart size={20} /> 상품권 구매하기</> : <>{gateway ? "가상계좌 결제하기" : "가상계좌 발급하기"} <ArrowRight size={18} /></>}
      </Button>
    </form>
  );
}

function Details({ rows }: { rows: [string, string][] }) {
  return (
    <dl className="space-y-3 rounded-2xl bg-gray-50 p-4 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
          <dt className="text-gray-600">{label}</dt>
          <dd className="text-right font-bold tabular-nums [overflow-wrap:anywhere]">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function DepositDetails({ pending }: { pending: PendingCharge }) {
  return (
    <>
      <div>
        <h3 className="flex items-center gap-2 font-bold"><Clock size={18} className="text-accent-600" /> 입금 대기</h3>
        <p className="mt-2 text-sm font-semibold text-accent-700">테스트용 가상계좌입니다. 실제로 송금하지 마세요.</p>
      </div>
      <Details rows={[
        ["입금 금액", formatKRW(pending.amount)],
        ["은행", pending.bank],
        ["계좌번호", pending.account],
        ["예금주", pending.holder],
        ["입금 기한", formatDateTime(pending.dueDate, { dateStyle: "medium", timeStyle: "short" })],
      ]} />
    </>
  );
}

export function Charge({ options }: { options: Options }) {
  const gateway = useBeforeGateway();
  const [draft, setDraft] = useState<CheckoutDraft>();
  const { bankEnabled, pending, brands } = options;
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(pending || bankEnabled || !brands.length ? "bank" : "gift");
  const [brandKey, setBrandKey] = useState(brands[0]?.key);
  const brand = brands.find(item => item.key === brandKey) ?? brands[0];
  const [value, setValue] = useState("");
  const amount = parseAmount(value);
  const [pin, setPin] = useState("");
  const [review, setReview] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  const message = useRef<HTMLParagraphElement>(null);
  const [busy, startTransition] = useTransition();
  const locked = useRef(false);
  const request = useRef<{ key: string; id: string } | null>(null);
  const bank = mode === "bank";

  useEffect(() => {
    if (notice) message.current?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  function selectMode(next: Mode) {
    if (mode === next) return;
    setMode(next);
    setValue("");
    setPin("");
    setNotice(null);
  }

  function send(command: Command) {
    if (busy || locked.current) return;
    locked.current = true;
    setNotice(null);
    setReview(false);
    startTransition(async () => {
      try {
        const result = await pointChargeAction(command);
        request.current = null;
        if (!result.ok) {
          setNotice({ text: result.message, error: true });
          return;
        }
        if (result.gateway) { setDraft(result.gateway); setPin(""); return; }
        setValue("");
        setPin("");
        if (result.credited) setNotice({ text: formatPoint(result.credited) + " 충전이 완료되었습니다." });
        else if (command.method === "cancel") setNotice({ text: "가상계좌 발급을 취소했습니다." });
        else if (command.method === "bank" && result.pending && result.pending.amount !== command.amount) {
          setNotice({ text: "이미 입금 대기 중인 계좌가 있습니다. 발급된 금액을 확인해 주세요." });
        }
      } catch {
        setNotice({ text: "처리 결과를 확인하지 못했습니다. 내역을 확인하고 다시 시도해 주세요.", error: true });
      } finally {
        locked.current = false;
        // 발급·취소·만료 및 다른 기기에서 변경된 대기 상태도 서버에서 다시 읽는다.
        router.refresh();
      }
    });
  }

  function submitAmount() {
    if (!validAmount(amount) || (bank ? !bankEnabled || pending : !brand)) return;
    // 응답을 받지 못해 같은 금액을 재시도할 때는 처음 요청의 ID를 재사용한다.
    const key = JSON.stringify([mode, bank ? null : brand.key, amount]);
    if (request.current?.key !== key) request.current = { key, id: newRequestId() };
    const details = { amount, requestId: request.current.id };
    send(bank ? { method: "bank", ...details } : { method: "buy", brand: brand.key, ...details });
  }

  const amountForm = (
    <AmountForm
      buy={!bank}
      value={value}
      onChange={text => { setValue(text); setNotice(null); }}
      onSubmit={bank || gateway ? submitAmount : () => setReview(true)}
    />
  );

  return (
    <div className="space-y-6">
      <fieldset disabled={busy} aria-busy={busy} className="min-w-0 space-y-6">
        <MethodTabs
          label="충전 수단"
          value={mode}
          onChange={selectMode}
          tabs={[
            { key: "bank", title: "가상계좌 충전", desc: gateway ? "가상계좌로 입금하여 충전" : "테스트 전용 · 실제 송금 금지", icon: Ico.Card, disabled: !bankEnabled && !pending },
            { key: "gift", title: "상품권 충전", desc: "상품권을 구매하거나 PIN을 등록하여 충전", icon: Ico.Gift, disabled: !brands.length },
          ]}
        />
        <div className="grid min-w-0 items-start gap-6 xl:grid-cols-2">
          {bank ? (
            <>
              <section className="min-w-0">
                <StepHeader n={1} title="충전 금액" desc={gateway ? "1P는 1원입니다. 충전할 금액을 선택하거나 직접 입력하세요." : "1P는 1원입니다. 영상 구매와 맞춤 의뢰에 쓸 수 있어요."} />
                <Card>
                  {pending ? (
                    <p className="text-sm leading-relaxed text-gray-600">
                      <strong className="block text-2xl font-extrabold tabular-nums text-accent-700">{formatKRW(pending.amount)}</strong>
                      입금을 기다리고 있습니다. 금액을 바꾸려면 발급을 취소한 뒤 다시 신청해 주세요.
                    </p>
                  ) : bankEnabled ? amountForm : <p className="text-sm text-gray-600">현재 가상계좌 충전을 이용할 수 없습니다.</p>}
                </Card>
              </section>
              <section className="min-w-0 space-y-3">
                {gateway ? <>
                  <StepHeader n={2} title="충전 내역 확인" desc="선택한 금액과 충전될 포인트를 확인하세요." />
                  <Details rows={[["충전 방법", "가상계좌"], ["충전 예정", validAmount(amount) ? formatPoint(amount) : "—"]]} />
                  <InfoList items={["발급된 계좌에 신청한 금액과 동일한 금액을 입금해 주세요.", "입금 확인 후 잔액에 반영됩니다."]} />
                </> : <>
                <StepHeader n={2} title="입금 계좌" desc="발급된 계좌와 입금 기한을 확인하세요." />
                {pending ? (
                  <Card className="space-y-4">
                    <DepositDetails pending={pending} />
                    <div className="grid gap-2 sm:grid-cols-[1fr_2fr]">
                      <Button size="lg" variant="outline" onClick={() => send({ method: "cancel", id: pending.id })}>발급 취소</Button>
                      {bankEnabled && <Button size="lg" onClick={() => send({ method: "confirm", id: pending.id })}>테스트 입금 완료</Button>}
                    </div>
                  </Card>
                ) : (
                  <div className="flex items-center gap-4 rounded-2xl border border-dashed border-accent-200 bg-white p-5 text-sm text-gray-600">
                    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-accent-50 text-accent-700"><Ico.Bank size={24} /></span>
                    <p>금액을 정하고 가상계좌를 발급하면 계좌번호가 여기에 표시됩니다.</p>
                  </div>
                )}
                <InfoList items={[
                  "테스트 전용 계좌입니다. 실제로 송금하지 마세요.",
                  "테스트 입금을 완료하면 포인트가 바로 충전됩니다.",
                  "입금 기한이 지나면 계좌를 다시 발급받아야 합니다.",
                ]} />
                </>}
              </section>
            </>
          ) : !brand ? (
            <p className="text-sm text-gray-600">현재 충전할 수 있는 상품권이 없습니다.</p>
          ) : (
            <>
              <section className="min-w-0">
                <StepHeader n={1} title="상품권 구매" desc="구매하실 상품권 종류와 금액을 선택하세요." />
                <Card className="space-y-4">
                  <GiftBrandSelect brands={brands} value={brand.key} onChange={key => { setBrandKey(key); setNotice(null); }} />
                  {amountForm}
                </Card>
              </section>
              <section className="min-w-0">
                <StepHeader n={2} title="상품권 사용하기" desc="보유한 상품권의 PIN 번호를 입력하여 포인트로 충전하세요." />
                <GiftPinForm
                  pin={pin}
                  onPinChange={next => { setPin(next); setNotice(null); }}
                  onSubmit={() => send({ method: "pin", pin: normalizePin(pin) })}
                  disabled={busy}
                  submitLabel="상품권 사용하기"
                  notes={[
                    <strong key="test" className="text-accent-700">{gateway ? "크레비오에서 발급한 PIN을 입력하세요." : "관리자가 발행한 테스트 PIN만 입력하세요. 실제 상품권은 사용할 수 없습니다."}</strong>,
                    "PIN 번호는 대소문자를 구분하지 않습니다.",
                    "상품권에 남은 금액이 모두 포인트로 충전되며, 사용한 상품권은 다시 쓸 수 없습니다.",
                  ]}
                />
              </section>
            </>
          )}
        </div>
      </fieldset>
      {busy && <p role="status" className="text-center text-sm text-gray-600">처리 중입니다.</p>}
      {notice && (
        <p ref={message} role={notice.error ? "alert" : "status"} className={cn(
          "scroll-my-24 rounded-xl p-3 text-sm font-semibold",
          notice.error ? "bg-red-50 text-red-700" : "bg-accent-50 text-accent-700",
        )}>{notice.text}</p>
      )}
      {draft && <CheckoutConfirmation draft={draft} onClose={() => setDraft(undefined)} />}
      {review && brand && (
        <Dialog label="상품권 구매 내역 확인" onClose={() => setReview(false)}>
          <p className="mb-4 text-sm leading-relaxed text-gray-600">테스트 구매로 실제 결제 없이 즉시 포인트가 충전됩니다.</p>
          <Details rows={[
            ["상품권 종류", brand.label],
            ["총 구매 금액", formatKRW(amount)],
            ["충전 포인트", formatPoint(amount)],
          ]} />
          <div className="mt-5 grid grid-cols-[1fr_2fr] gap-2">
            <Button variant="outline" onClick={() => setReview(false)}>취소</Button>
            <Button disabled={busy} onClick={submitAmount}>테스트 구매하기</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
