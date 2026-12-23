"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { GiftBrandPicker } from "@/components/service-payment/gift-brand-picker";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Gift, Landmark, RotateCcw, ShoppingBag, Ticket } from "lucide-react";
import { Button, Input, Label } from "@/components/ui";
import { Dialog } from "@/components/ui/dialog";
import { pointChargeAction } from "@/lib/actions/point-charge-actions";
import { cn } from "@/lib/cn";
import { formatDateTime } from "@/lib/date";
import { formatKRW, formatPoint } from "@/lib/money";
import type { getPointChargeOptions, PendingCharge } from "@/lib/payment/point-charge";
import { isValidPinFormat, normalizePin } from "@/lib/service-payment/catalog";

type Options = ReturnType<typeof getPointChargeOptions>;
type Command = Parameters<typeof pointChargeAction>[0];
type Mode = "bank" | "buy" | "pin";
type Notice = { text: string; error?: boolean };

const ADD_AMOUNTS = [50_000, 100_000, 300_000, 500_000];
const MAX_AMOUNT = 100_000_000;
const GIFT_MODES = [
  { key: "buy", icon: ShoppingBag, label: "상품권 구매", hint: "구매 후 충전" },
  { key: "pin", icon: Ticket, label: "보유 상품권", hint: "PIN 등록 충전" },
] as const;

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
  const amount = parseAmount(value);
  const invalid = value !== "" && !validAmount(amount);
  return (
    <form onSubmit={event => {
      event.preventDefault();
      if (validAmount(amount)) onSubmit();
    }}>
      <h3 className="mb-3 font-bold">{buy ? "상품권 구매 금액" : "충전 금액 선택"}</h3>
      <div className="grid grid-cols-2 gap-2">
        {ADD_AMOUNTS.map(add => (
          <Button
            key={add}
            type="button"
            variant="outline"
            className="px-1 tabular-nums hover:border-accent-300 hover:text-accent-700"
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
        {buy ? "상품권 구매하기" : "가상계좌 발급하기"} <ArrowRight size={18} />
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
  const { bankEnabled, pending, brands } = options;
  const router = useRouter();
  const [mode, setMode] = useState<Mode>(pending || bankEnabled || !brands.length ? "bank" : "buy");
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
  const invalidPin = /[^a-zA-Z0-9\s-]/.test(pin) || normalizePin(pin).length > 16;
  const validPin = !invalidPin && isValidPinFormat(pin);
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
      onSubmit={bank ? submitAmount : () => setReview(true)}
    />
  );

  return (
    <>
      <fieldset disabled={busy} aria-busy={busy} className="min-w-0 space-y-5">
        <div role="group" aria-label="충전 수단" className="grid grid-cols-2 gap-1 rounded-2xl bg-gray-100 p-1">
          {[
            { key: "bank", label: "가상계좌 입금", icon: Landmark, selected: bank },
            { key: "buy", label: "상품권 충전", icon: Gift, selected: !bank },
          ].map(({ key, label, icon: Icon, selected }) => (
            <button
              key={key}
              type="button"
              aria-pressed={selected}
              onClick={() => { if (!selected) selectMode(key === "bank" ? "bank" : "buy"); }}
              className={cn(
                "flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-sm font-bold",
                selected ? "bg-white text-accent-700 shadow-sm" : "text-gray-600",
              )}
            >
              <Icon size={16} aria-hidden /> {label}
            </button>
          ))}
        </div>
        {bank ? (
          <>
            {pending && <DepositDetails pending={pending} />}
            {!bankEnabled && <p className="text-sm text-gray-600">현재 가상계좌 입금을 이용할 수 없습니다.</p>}
            {pending ? (
              <div className="grid gap-2">
                {bankEnabled && <Button size="lg" onClick={() => send({ method: "confirm", id: pending.id })}>테스트 입금 완료</Button>}
                <Button variant="outline" onClick={() => send({ method: "cancel", id: pending.id })}>발급 취소</Button>
              </div>
            ) : bankEnabled && (
              <>
                {amountForm}
                <p className="text-center text-xs text-gray-600">테스트 전용입니다. 실제로 송금하지 마세요.</p>
              </>
            )}
          </>
        ) : !brand ? (
          <p className="text-sm text-gray-600">현재 충전할 수 있는 상품권이 없습니다.</p>
        ) : (
          <>
            <div>
              <h3 className="mb-3 font-bold">상품권 충전 방법</h3>
              <div role="group" aria-label="상품권 충전 방법" className="grid grid-cols-2 gap-2">
                {GIFT_MODES.map(({ key, label, hint, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    aria-pressed={mode === key}
                    onClick={() => selectMode(key)}
                    className={cn(
                      "grid justify-items-center gap-1 rounded-2xl border py-4 text-sm font-bold",
                      mode === key ? "border-accent-500 bg-accent-50 text-accent-700 ring-1 ring-accent-500" : "border-gray-200",
                    )}
                  >
                    <Icon size={22} aria-hidden />{label}
                    <span className="text-xs font-normal text-gray-600">{hint}</span>
                  </button>
                ))}
              </div>
            </div>
            <GiftBrandPicker brands={brands} selected={brand.key} onChange={key => { setBrandKey(key); setNotice(null); }} />
            {mode === "buy" ? amountForm : (
              <form onSubmit={event => {
                event.preventDefault();
                if (validPin) send({ method: "pin", brand: brand.key, pin: normalizePin(pin) });
              }}>
                <Label htmlFor="test-pin">보유 상품권 PIN 번호</Label>
                <p id="pin-hint" className="mb-3 text-sm leading-relaxed text-accent-700">
                  관리자가 발행한 테스트 PIN 16자리만 입력하세요. 실제 상품권은 사용할 수 없습니다.
                </p>
                <Input
                  id="test-pin"
                  aria-describedby="pin-hint"
                  aria-invalid={invalidPin}
                  autoComplete="off"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="테스트 PIN 16자리"
                  value={pin}
                  onChange={event => { setPin(event.target.value); setNotice(null); }}
                />
                {invalidPin && <p role="alert" className="mt-2 text-sm text-red-700">영문과 숫자 16자리를 확인해 주세요.</p>}
                <Button size="lg" type="submit" className="mt-4 w-full" disabled={!validPin}>상품권 사용하기</Button>
              </form>
            )}
          </>
        )}
      </fieldset>
      {busy && <p role="status" className="mt-3 text-center text-sm text-gray-600">처리 중입니다.</p>}
      {notice && (
        <p ref={message} role={notice.error ? "alert" : "status"} className={cn(
          "mt-3 scroll-my-24 rounded-xl p-3 text-sm font-semibold",
          notice.error ? "bg-red-50 text-red-700" : "bg-accent-50 text-accent-700",
        )}>{notice.text}</p>
      )}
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
    </>
  );
}
