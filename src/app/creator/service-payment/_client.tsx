"use client";

import { useMemo, useState, useTransition } from "react";
import { GiftBrandPicker } from "@/components/service-payment/gift-brand-picker";
import { useRouter } from "next/navigation";
import { BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/cn";
import { Button, PageHeader } from "@/components/ui";
import {
  SERVICE_CATALOG,
  SERVICE_ORDER_STATUS_LABELS,
  SERVICE_PAYMENT_METHOD_LABELS,
  SERVICE_PROGRESS_LABELS,
  GIFT_CARD_STATUS_LABELS,
  GIFT_CARD_SOURCE_LABELS,
  computeServiceItems,
  type ServiceDef,
  type ServiceSelection,
} from "@/lib/service-payment/catalog";
import {
  createBankTransferOrderAction,
  payWithGiftCardsAction,
  purchaseGiftCardAction,
  verifyGiftCardPinAction,
  cancelMyServiceOrderAction,
  type GiftCardView,
  type OrderSummary,
  type PurchasedGiftCard,
} from "@/lib/actions/service-payment-actions";
import { Checkbox, CopyButton, Ico, InfoList, Modal, ServiceTile, StepHeader, Stepper, won } from "@/components/service-payment/ui";
import type { OrderView, ServicePaymentPageData } from "./_types";

type Method = "bank_transfer" | "gift_card";
type Tone = "gray" | "green" | "yellow" | "red" | "blue" | "purple";

interface SelState {
  option_key: string | null;
  channels: string[];
  quantity: number;
  note: string;
}

const toneCls: Record<Tone, string> = {
  gray: "bg-gray-100 text-gray-600",
  green: "bg-green-50 text-green-700",
  yellow: "bg-accent-50 text-accent-700",
  red: "bg-red-50 text-red-700",
  blue: "bg-blue-50 text-blue-700",
  purple: "bg-purple-50 text-purple-700",
};

function Pill({ tone, children }: { tone: Tone; children: React.ReactNode }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold", toneCls[tone])}>{children}</span>;
}

const METHOD_TONE: Record<string, Tone> = { bank_transfer: "blue", gift_card: "green", quote: "purple" };

function defaultSel(def: ServiceDef): SelState {
  if (def.pricing.kind === "options") return { option_key: def.pricing.options[0]?.key ?? null, channels: [], quantity: 1, note: "" };
  if (def.pricing.kind === "sns") return { option_key: null, channels: [def.pricing.channels[0].key], quantity: 1, note: "" };
  return { option_key: null, channels: [], quantity: 1, note: "" };
}

function formatPinInput(v: string) {
  const n = v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 16);
  return n.match(/.{1,4}/g)?.join("-") ?? "";
}

export function ServicePaymentClient({ data }: { data: ServicePaymentPageData }) {
  const router = useRouter();
  const { settings } = data;
  const [pending, startTransition] = useTransition();
  const [busy, setBusy] = useState<string | null>(null);

  const [method, setMethod] = useState<Method>(settings.bank_transfer_enabled || !settings.gift_card_enabled ? "bank_transfer" : "gift_card");
  const [selected, setSelected] = useState<Record<string, SelState>>({});
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  // 계좌이체 입력
  const [depositor, setDepositor] = useState(data.userName);
  const [receiptType, setReceiptType] = useState<"none" | "income" | "expense">("none");
  const [receiptId, setReceiptId] = useState("");
  const [memo, setMemo] = useState("");

  // 상품권
  const [giftMode, setGiftMode] = useState<"buy" | "owned">(settings.gift_card_purchase_enabled && !data.giftCards.some((c) => c.usable) ? "buy" : "owned");
  const [brand, setBrand] = useState(settings.gift_card_brands[0]?.key ?? "");
  const [buyAmount, setBuyAmount] = useState(0);
  const [pin, setPin] = useState("");
  const [applied, setApplied] = useState<GiftCardView[]>([]);

  // 모달
  const [guideOpen, setGuideOpen] = useState(false);
  const [buyConfirm, setBuyConfirm] = useState(false);
  const [purchased, setPurchased] = useState<PurchasedGiftCard | null>(null);
  const [result, setResult] = useState<{ method: Method; summary: OrderSummary } | null>(null);
  const [detail, setDetail] = useState<OrderView | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderView | null>(null);

  // 내역
  const [historyTab, setHistoryTab] = useState<"orders" | "cards">("orders");
  const [showCount, setShowCount] = useState(10);

  const selections: ServiceSelection[] = useMemo(
    () =>
      SERVICE_CATALOG.filter((s) => selected[s.key]).map((s) => ({
        service_key: s.key,
        option_key: selected[s.key].option_key,
        channels: selected[s.key].channels,
        quantity: selected[s.key].quantity,
        note: selected[s.key].note || null,
      })),
    [selected]
  );
  const calc = useMemo(() => (selections.length ? computeServiceItems(selections) : null), [selections]);
  const total = calc && calc.ok ? calc.total : 0;
  const quoteOnly = !!calc && calc.ok && calc.payable.length === 0;
  const appliedSum = applied.reduce((s, c) => s + c.balance, 0);
  const shortage = Math.max(0, total - appliedSum);

  const ownedUsable = data.giftCards.filter((g) => g.usable && !applied.some((a) => a.id === g.id));

  const notify = (ok: boolean, text: string) => {
    setFlash({ ok, text });
    window.setTimeout(() => setFlash((f) => (f?.text === text ? null : f)), 5000);
  };

  const run = (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    startTransition(async () => {
      try {
        await fn();
      } catch {
        notify(false, "처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
      } finally {
        setBusy(null);
      }
    });
  };

  const toggle = (def: ServiceDef) =>
    setSelected((prev) => {
      const next = { ...prev };
      if (next[def.key]) delete next[def.key];
      else next[def.key] = defaultSel(def);
      return next;
    });

  const patch = (key: string, p: Partial<SelState>) => setSelected((prev) => ({ ...prev, [key]: { ...prev[key], ...p } }));

  const resetSelection = () => {
    setSelected({});
    setMemo("");
    setApplied([]);
  };

  // --- 결제 실행 -------------------------------------------------------------
  const submitPayment = () => {
    if (!calc) return notify(false, "이용하실 서비스를 선택하세요.");
    if (!calc.ok) return notify(false, calc.message);
    if (method === "bank_transfer") {
      run("pay", async () => {
        const r = await createBankTransferOrderAction({
          selections,
          depositor_name: depositor,
          cash_receipt_type: receiptType,
          cash_receipt_identifier: receiptId,
          memo,
        });
        if (!r.ok || !r.data) return notify(false, r.message);
        setResult({ method, summary: r.data });
        resetSelection();
        router.refresh();
      });
    } else {
      if (!quoteOnly && shortage > 0) return notify(false, `상품권 잔액이 ${won(shortage)} 부족합니다. 상품권을 추가로 등록해주세요.`);
      run("pay", async () => {
        const r = await payWithGiftCardsAction({ selections, gift_card_ids: applied.map((a) => a.id), memo });
        if (!r.ok || !r.data) return notify(false, r.message);
        setResult({ method, summary: r.data });
        resetSelection();
        router.refresh();
      });
    }
  };

  const applyPin = () =>
    run("pin", async () => {
      const r = await verifyGiftCardPinAction(pin, brand);
      if (!r.ok || !r.data) return notify(false, r.message);
      const card = r.data;
      setApplied((prev) => (prev.some((p) => p.id === card.id) ? prev : [...prev, card]));
      setPin("");
      notify(true, r.message);
      router.refresh();
    });

  const buyGiftCard = () =>
    run("buy", async () => {
      const r = await purchaseGiftCardAction({ brand, amount: buyAmount });
      setBuyConfirm(false);
      if (!r.ok || !r.data) return notify(false, r.message);
      setPurchased(r.data);
      setBuyAmount(0);
      router.refresh();
    });

  const confirmCancel = () => {
    if (!cancelTarget) return;
    const id = cancelTarget.id;
    run("cancel", async () => {
      const r = await cancelMyServiceOrderAction(id);
      setCancelTarget(null);
      setDetail(null);
      notify(r.ok, r.message);
      router.refresh();
    });
  };

  const brandLabel = settings.gift_card_brands.find((b) => b.key === brand)?.label ?? "";
  const bankTitle = settings.test_deposit ? "가상계좌 입금" : "계좌이체";
  const payLabel = quoteOnly ? "견적 요청하기" : method === "gift_card" ? "상품권으로 결제" : settings.test_deposit ? "가상계좌 발급하기" : "입금 계좌 확인하기";
  const methodDisabled = (m: Method) => (m === "bank_transfer" ? !settings.bank_transfer_enabled : !settings.gift_card_enabled);
  const payDisabled = pending || !calc || !calc.ok || (!quoteOnly && (methodDisabled(method) || (method === "gift_card" && (shortage > 0 || applied.length === 0))));

  return (
    <div className="mx-auto max-w-[1200px] space-y-6 pb-10">
      {/* 헤더 */}
      <PageHeader
        title="서비스 이용대금 결제"
        description="서비스와 결제 방법을 선택하고 결제 내역을 확인하세요."
        action={
          <Button type="button" onClick={() => setGuideOpen(true)} variant="outline" aria-haspopup="dialog">
            <Ico.Help size={18} />결제 이용 안내
          </Button>
        }
      />

      {flash && (
        <div className={cn("fixed inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-md items-start gap-2 rounded-2xl border px-4 py-3 text-sm shadow-lg sm:bottom-6", flash.ok ? "border-green-500/30 bg-green-50 text-green-700" : "border-red-500/30 bg-red-50 text-red-700")} role="status">
          {flash.ok ? <Ico.CheckCircle size={18} className="mt-px shrink-0" /> : <Ico.Alert size={18} className="mt-px shrink-0" />}
          <span className="flex-1">{flash.text}</span>
          <button type="button" onClick={() => setFlash(null)} className="opacity-60 hover:opacity-100" aria-label="닫기">
            <Ico.X size={16} />
          </button>
        </div>
      )}

      {/* 결제 방법 탭 */}
      <div className="grid grid-cols-2 gap-2 rounded-2xl border border-gray-200 bg-white p-1.5" role="group" aria-label="결제 방법">
        {(
          [
            { key: "bank_transfer", title: bankTitle, desc: settings.test_deposit ? "테스트 전용 · 실제 송금 금지" : "회사 계좌에 입금 후 관리자가 확인합니다.", icon: Ico.Bank },
            { key: "gift_card", title: "상품권 결제", desc: "상품권 구매 또는 보유 PIN 등록", icon: Ico.Gift },
          ] as const
        ).map((t) => {
          const active = method === t.key;
          const disabled = methodDisabled(t.key);
          const I = t.icon;
          return (
            <button
              key={t.key}
              type="button"
              disabled={disabled}
              onClick={() => setMethod(t.key)}
              className={cn(
                "flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl px-1 py-3 transition sm:flex-row sm:justify-start sm:gap-4 sm:px-5 sm:text-left",
                active ? "bg-accent-50 text-accent-700 ring-2 ring-inset ring-accent-400" : "bg-white text-gray-600 hover:bg-gray-50",
                disabled && "cursor-not-allowed opacity-40"
              )}
              aria-pressed={active}
            >
              <I size={23} className={active ? "text-accent-600" : "text-gray-500"} />
              <span>
                <span className="block text-sm font-extrabold sm:text-lg">{t.title}</span>
                <span className={cn(disabled ? "block text-xs" : "sr-only text-sm sm:not-sr-only", active ? "text-black/60" : "text-gray-500")}>{disabled ? "현재 이용할 수 없습니다" : t.desc}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* 본문 2단 */}
      <div className="grid gap-6 xl:grid-cols-2 xl:grid-rows-[auto_1fr]">
        {/* 1. 서비스 선택 */}
        <section>
          <StepHeader n={1} title="서비스 선택" desc="이용하실 서비스를 선택하세요. (복수 선택 가능)" />
          <div className="divide-y divide-gray-200 overflow-hidden rounded-2xl border border-gray-200 bg-white">
            {SERVICE_CATALOG.map((def) => {
              const sel = selected[def.key];
              const [price, unit] = def.priceLabel.split(" / ");
              const item = sel && calc && calc.ok ? calc.items.find((i) => i.service_key === def.key) : undefined;
              return (
                <div key={def.key} className={cn("transition", sel && "bg-accent-400/[0.04]")}>
                  <button type="button" onClick={() => toggle(def)} className="flex w-full items-center gap-2 px-3 py-3 text-left hover:bg-accent-50 sm:gap-3 sm:px-4" aria-pressed={!!sel}>
                    <Checkbox checked={!!sel} />
                    <ServiceTile icon={def.icon} tile={def.tile} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-bold text-gray-900">{def.name}</span>
                      <span className="mt-0.5 block text-xs leading-relaxed text-gray-500">{def.description}</span>
                      <span className="mt-0.5 block text-xs font-semibold text-gray-600 sm:hidden">{def.priceLabel}</span>
                    </span>
                    <span className="hidden shrink-0 text-right text-[13px] text-gray-800 sm:block">
                      <span className="font-semibold">{price}</span>
                      {unit && <span className="text-gray-500"> / {unit}</span>}
                    </span>
                  </button>

                  {sel && (
                    <div className="space-y-3 px-4 pb-4 sm:pl-[88px]">
                      {def.pricing.kind === "options" && (
                        <div className="flex flex-wrap gap-1.5">
                          {def.pricing.options.map((o) => (
                            <button
                              key={o.key}
                              type="button"
                              onClick={() => patch(def.key, { option_key: o.key })}
                              className={cn(
                                "min-h-10 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                                sel.option_key === o.key ? "border-accent-400 bg-accent-50 text-accent-700" : "border-gray-200 text-gray-600 hover:border-gray-200"
                              )}
                            >
                              {o.label} · {won(o.price)}
                            </button>
                          ))}
                        </div>
                      )}
                      {def.pricing.kind === "sns" && (
                        <div>
                          <div className="mb-1.5 text-xs text-gray-500">배포 채널 (채널당 {won(def.pricing.perChannel)})</div>
                          <div className="flex flex-wrap gap-1.5">
                            {def.pricing.channels.map((c) => {
                              const on = sel.channels.includes(c.key);
                              return (
                                <button
                                  key={c.key}
                                  type="button"
                                  onClick={() => patch(def.key, { channels: on ? sel.channels.filter((x) => x !== c.key) : [...sel.channels, c.key] })}
                                  className={cn(
                                    "inline-flex items-center gap-1 min-h-10 rounded-full border px-3 py-1.5 text-xs font-semibold transition",
                                    on ? "border-accent-400 bg-accent-50 text-accent-700" : "border-gray-200 text-gray-600 hover:border-gray-200"
                                  )}
                                >
                                  {on && <Ico.Check size={12} />}
                                  {c.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}
                      {def.pricing.kind === "quote" ? (
                        <div className="space-y-2">
                          <textarea
                            value={sel.note}
                            onChange={(e) => patch(def.key, { note: e.target.value.slice(0, 500) })}
                            rows={2}
                            placeholder="원하시는 서비스 범위나 일정 등을 간단히 적어주세요. (선택)"
                            className="w-full resize-none rounded-lg border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-accent-400/60 focus:outline-none"
                          />
                          <p className="text-xs text-blue-700">견적 요청으로 접수되며, 확정 금액은 담당자가 안내드립니다.</p>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs text-gray-500">{def.pricing.kind === "sns" ? "크리에이터 수" : "수량"}</span>
                            <Stepper value={sel.quantity} max={def.maxQuantity} onChange={(v) => patch(def.key, { quantity: v })} unit={def.pricing.unit} />
                          </div>
                          <div className="text-sm text-gray-600">
                            소계 <span className="ml-1 font-extrabold text-gray-900">{item ? won(item.amount) : "-"}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

        </section>

        {/* 우측: 결제 수단별 */}
        <section className="min-w-0 space-y-6 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          {method === "bank_transfer" ? (
            <>
              <div>
                <StepHeader n={2} title={bankTitle} desc={settings.test_deposit ? "테스트 전용 계좌입니다. 실제로 송금하지 마세요." : "입금 신청 후 안내되는 회사 계좌로 결제해 주세요."} />
                <div className="ws-card space-y-4 border border-gray-200 bg-white p-4 sm:p-5">
                  {data.virtualAccount ? (
                    <div className="rounded-xl bg-accent-50 p-4">
                      <div className="flex items-center gap-2 text-sm font-bold text-accent-700">
                        <Ico.Bank size={14} />
                        {settings.test_deposit ? "테스트 가상계좌" : "내 전용 가상계좌"}
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <span className="text-sm font-bold text-gray-600">{data.virtualAccount.bank_name}</span>
                        <span className="break-all font-mono text-lg font-black text-gray-900">{data.virtualAccount.account_no}</span>
                        {!settings.test_deposit && <CopyButton text={data.virtualAccount.account_no.replace(/-/g, "")} label="계좌 복사" />}
                      </div>
                      <div className="mt-1 text-xs text-gray-500">예금주 {data.virtualAccount.account_holder}</div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-gray-200 p-4 text-sm text-gray-500">
                      <div className="flex items-center gap-2 font-semibold text-gray-800">
                        <Ico.Bank size={16} />
                        {settings.test_deposit ? "테스트 가상계좌 발급" : "회사 입금 계좌"}
                      </div>
                      <p className="mt-1 text-[13px]">
                        {settings.test_deposit ? "처음 신청할 때 회원 전용 계좌가 발급됩니다." : "신청이 완료되면 계좌번호를 확인할 수 있습니다."}
                        <span className="mt-1 block">{settings.virtual_account_bank} · 예금주 {settings.account_holder}</span>
                      </p>
                    </div>
                  )}

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-gray-800">입금자명</span>
                    <input
                      value={depositor}
                      onChange={(e) => setDepositor(e.target.value.slice(0, 20))}
                      placeholder="입금자 이름"
                      className="h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-900 placeholder:text-gray-500 focus:border-accent-400/60 focus:outline-none"
                    />
                  </label>

                  <div>
                    <span className="mb-1.5 block text-sm font-semibold text-gray-800">현금영수증</span>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          ["none", "미발행"],
                          ["income", "소득공제"],
                          ["expense", "지출증빙"],
                        ] as const
                      ).map(([k, l]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setReceiptType(k)}
                          className={cn(
                            "min-h-11 rounded-xl border text-[13px] font-semibold transition",
                            receiptType === k ? "border-accent-400 bg-accent-50 text-accent-700" : "border-gray-200 text-gray-600 hover:border-gray-200"
                          )}
                        >
                          {l}
                        </button>
                      ))}
                    </div>
                    {receiptType !== "none" && (
                      <input
                        value={receiptId}
                        onChange={(e) => setReceiptId(e.target.value.replace(/[^\d-]/g, "").slice(0, 13))}
                        inputMode="numeric"
                        placeholder={receiptType === "income" ? "휴대폰 번호 (예: 010-1234-5678)" : "사업자등록번호 10자리"}
                        className="mt-2 h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-900 placeholder:text-gray-500 focus:border-accent-400/60 focus:outline-none"
                      />
                    )}
                  </div>

                  <label className="block">
                    <span className="mb-1.5 block text-sm font-semibold text-gray-800">
                      요청사항 <span className="font-normal text-gray-500">(선택)</span>
                    </span>
                    <textarea
                      value={memo}
                      onChange={(e) => setMemo(e.target.value.slice(0, 500))}
                      rows={2}
                      placeholder="서비스 진행 관련 요청사항을 남겨주세요."
                      className="w-full resize-none rounded-xl border border-gray-200 bg-gray-50 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-accent-400/60 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div>
                <StepHeader n={3} title="입금 안내" />
                <InfoList
                  tone={settings.test_deposit ? "amber" : "default"}
                  items={settings.test_deposit ? [
                    "실제 송금은 필요하지 않습니다. 관리자가 테스트 입금을 확인하면 결제가 완료됩니다.",
                    `주문은 신청 후 ${settings.deposit_deadline_hours}시간 동안 유효합니다. 결제 내역에서 상태를 확인하세요.`,
                  ] : [
                    <>신청 후 <b className="text-gray-800">{settings.deposit_deadline_hours}시간 이내</b>에 결제 금액과 동일한 금액을 입금해 주세요.</>,
                    "관리자가 입금을 확인하면 결제가 완료됩니다. 기한이 지나면 주문은 자동으로 만료됩니다.",
                    `입금 계좌는 ${BRAND_NAME} 서비스 이용대금 납부 전용입니다.`,
                  ]}
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <StepHeader n={2} title="상품권 결제" desc="상품권을 새로 구매하거나 보유한 PIN을 등록하세요." />
                <div className="ws-card space-y-5 border border-gray-200 bg-white p-4 sm:p-5">
                  <div role="group" aria-label="상품권 이용 방법" className="grid grid-cols-2 gap-2">
                    {([
                      { key: "buy", title: "상품권 구매", note: settings.gift_card_purchase_enabled ? "테스트 구매" : "구매 준비 중", icon: Ico.Cart },
                      { key: "owned", title: "보유 상품권", note: "PIN 등록", icon: Ico.Gift },
                    ] as const).map(({ key, title, note, icon: Icon }) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setGiftMode(key)}
                        aria-pressed={giftMode === key}
                        className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border border-gray-200 px-1 text-gray-700 transition hover:border-accent-200 aria-pressed:border-accent-400 aria-pressed:bg-accent-50 aria-pressed:text-accent-700 aria-pressed:ring-1 aria-pressed:ring-accent-400"
                      >
                        <Icon size={20} />
                        <span className="text-sm font-extrabold">{title}</span>
                        <span className="text-xs">{note}</span>
                      </button>
                    ))}
                  </div>
                  <GiftBrandPicker brands={settings.gift_card_brands} selected={brand} onChange={setBrand} />
                  {giftMode === "buy" ? (
                    <div className="space-y-3">
                      <h3 className="text-sm font-bold text-gray-900">상품권 구매 금액</h3>
                      <div className="grid grid-cols-2 gap-2">
                        {settings.gift_card_purchase_amounts.map((a) => (
                          <button
                            key={a}
                            type="button"
                            aria-pressed={buyAmount === a}
                            onClick={() => setBuyAmount(a)}
                            className="min-h-11 rounded-full border border-gray-200 bg-white px-1 text-[13px] font-bold text-gray-700 transition hover:border-accent-300 aria-pressed:border-accent-400 aria-pressed:bg-accent-50 aria-pressed:text-accent-700 last:odd:col-span-2"
                          >
                            {won(a)}
                          </button>
                        ))}
                      </div>
                      <div className="rounded-xl bg-gray-50 px-4 py-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-gray-700">총 구매 금액</span>
                          <button type="button" onClick={() => setBuyAmount(0)} disabled={!buyAmount} className="min-h-10 px-1 text-[13px] font-medium text-gray-600 hover:text-accent-700 disabled:opacity-50">초기화</button>
                        </div>
                        <div className="text-right text-2xl font-black text-gray-900" aria-live="polite">{won(buyAmount)}</div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setBuyConfirm(true)}
                        disabled={!brandLabel || !buyAmount || pending || !settings.gift_card_purchase_enabled}
                        className="brand-primary flex h-12 w-full items-center justify-center gap-2 text-base disabled:opacity-40"
                      >
                        <Ico.Cart size={18} />
                        {settings.gift_card_purchase_enabled ? "상품권 구매하기" : "상품권 구매 준비 중"}
                      </button>
                      <p className="text-[13px] leading-relaxed text-gray-600">
                        {settings.gift_card_purchase_enabled ? "테스트 구매 시 실제 결제 없이 상품권 한 장이 내 계정에 등록됩니다." : "보유 상품권에서 발급받은 PIN을 등록해 주세요."}
                      </p>
                    </div>
                  ) : (
                    <form className="space-y-3" onSubmit={(e) => {
                      e.preventDefault();
                      if (brandLabel && pin.length === 19 && !pending) applyPin();
                    }}>
                      <label className="block text-sm font-bold text-gray-900">
                        <span className="mb-2 block">보유 상품권 PIN 번호</span>
                        <input
                          value={pin}
                          onChange={(e) => setPin(formatPinInput(e.target.value))}
                          aria-label="상품권 PIN 번호"
                          placeholder="XXXX-XXXX-XXXX-XXXX"
                          className="h-12 w-full min-w-0 rounded-xl border border-gray-200 bg-gray-50 px-3 font-mono text-base font-medium text-gray-900 placeholder:text-gray-500 focus:border-accent-400 focus:outline-none"
                          autoComplete="off"
                          spellCheck={false}
                        />
                      </label>
                      <p className="text-[13px] leading-relaxed text-gray-600">{BRAND_NAME}에서 발급한 영문·숫자 16자리를 입력하세요. 서비스 결제 시 결제 금액만큼 차감됩니다.</p>
                      <button type="submit" disabled={!brandLabel || pin.length < 19 || pending} className="brand-primary h-12 w-full text-base disabled:opacity-40">
                        {busy === "pin" ? "확인 중..." : "PIN 등록하고 적용하기"}
                      </button>
                    </form>
                  )}
                </div>
              </div>

              <div>
                <StepHeader n={3} title="사용할 상품권" desc="여러 장을 함께 사용할 수 있습니다. 남은 잔액은 다음 결제에 사용할 수 있어요." />

                {/* 적용 현황 */}
                <div className="mt-4 space-y-3 rounded-2xl border border-gray-200 bg-white p-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-bold text-gray-800">적용 상품권</span>
                    <span className="text-xs text-gray-500">{applied.length}장</span>
                  </div>
                  {applied.length === 0 ? (
                    <p className="text-[13px] text-gray-500">{ownedUsable.length ? "아래 보유 상품권을 눌러 적용하세요." : "상품권을 구매하거나 보유 PIN을 등록해 주세요."}</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {applied.map((c) => (
                        <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-2 rounded-xl bg-accent-50 px-3 py-2 text-sm sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                          <span className="min-w-0">
                            <span className="block font-semibold text-gray-900">{c.brand_label}</span>
                            <span className="block font-mono text-[11px] text-gray-500">{c.pin_masked}</span>
                          </span>
                          <span className="font-bold text-gray-900 sm:text-right">{won(c.balance)}</span>
                          <button type="button" onClick={() => setApplied((p) => p.filter((x) => x.id !== c.id))} className="col-start-2 row-span-2 row-start-1 flex size-11 items-center justify-center rounded-full text-gray-500 hover:bg-white hover:text-accent-700 sm:col-start-3 sm:row-span-1" aria-label={`${c.brand_label} ${c.pin_masked.slice(-4)} 적용 해제`}>
                            <Ico.X size={16} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {ownedUsable.length > 0 && (
                    <div>
                      <div className="mb-1.5 text-xs text-gray-500">보유 상품권</div>
                      <div className="grid gap-2">
                        {ownedUsable.map((g) => (
                          <button
                            key={g.id}
                            type="button"
                            onClick={() => setApplied((p) => [...p, { id: g.id, brand: g.brand, brand_label: g.brand_label, balance: g.balance, face_value: g.face_value, pin_masked: g.pin_masked }])}
                            className="flex min-h-12 flex-wrap items-center gap-2 rounded-xl border border-gray-200 px-3 py-2 text-left text-[13px] font-semibold text-gray-700 hover:border-accent-400 hover:text-accent-700"
                          >
                            <Ico.Plus size={16} className="text-accent-700" />
                            <span>{g.brand_label} <span className="font-mono text-xs text-gray-500">···· {g.pin_masked.slice(-4)}</span></span>
                            <span className="ml-auto text-gray-900">{won(g.balance)}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <dl className="space-y-1 border-t border-gray-200 pt-3 text-sm">
                    <div className="flex justify-between text-gray-500">
                      <dt>결제 금액</dt>
                      <dd className="font-semibold text-gray-900">{won(total)}</dd>
                    </div>
                    <div className="flex justify-between text-gray-500">
                      <dt>상품권 잔액 합계</dt>
                      <dd className="font-semibold text-gray-900">{won(appliedSum)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-gray-500">{shortage > 0 ? "부족 금액" : "결제 후 상품권 잔액"}</dt>
                      <dd className={cn("font-extrabold", shortage > 0 ? "text-red-700" : "text-green-700")}>{won(shortage > 0 ? shortage : appliedSum - total)}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            </>
          )}
        </section>

        {/* 합계 + 결제 버튼 */}
        <div className="ws-card flex flex-wrap items-center justify-between gap-3 self-start border border-accent-200 bg-accent-50 px-5 py-4 xl:col-start-1 xl:row-start-2">
          <div className="text-sm text-gray-600" aria-live="polite">
            {calc && calc.ok ? (
              <>
                선택 {calc.items.length}건
                {calc.quotes.length > 0 && <span className="text-blue-700"> (견적 요청 {calc.quotes.length}건)</span>}
                <button type="button" className="ml-3 min-h-10 text-xs font-medium underline underline-offset-2 hover:text-accent-700" disabled={pending} onClick={() => setSelected({})}>선택 초기화</button>
                <div className="mt-0.5 text-xl font-black text-gray-900">
                  {won(total)}
                  <span className="ml-1 text-xs font-medium text-gray-600">총 결제 금액</span>
                </div>
              </>
            ) : calc && !calc.ok ? (
              <span className="text-red-700">{calc.message}</span>
            ) : (
              "선택된 서비스가 없습니다."
            )}
          </div>
          <button
            type="button"
            onClick={submitPayment}
            disabled={payDisabled}
            className="brand-primary h-12 w-full px-6 text-base transition sm:w-auto active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            {busy === "pay" ? "처리 중..." : payLabel}
          </button>
        </div>
      </div>

      {/* 내역 */}
      <section>
        <div className="grid grid-cols-2 sm:flex">
          {(
            [
              ["orders", "결제 내역", data.orders.length],
              ["cards", "상품권 등록 내역", data.giftCards.length],
            ] as const
          ).map(([k, l, n]) => (
            <button
              key={k}
              type="button"
              onClick={() => setHistoryTab(k)}
              aria-pressed={historyTab === k}
              className={cn(
                "min-h-11 border px-1 text-sm font-bold sm:min-w-[150px] sm:px-5 transition first:rounded-tl-xl last:rounded-tr-xl",
                historyTab === k ? "border-accent-200 bg-accent-50 text-accent-700" : "border-gray-200 bg-gray-100 text-gray-500 hover:text-accent-700"
              )}
            >
              {l} <span className="ml-1 text-xs opacity-60">{n}</span>
            </button>
          ))}
        </div>
        <div className="overflow-x-auto rounded-b-2xl border border-gray-200 bg-white sm:rounded-tr-2xl">
          {historyTab === "orders" ? (
            data.orders.length === 0 ? (
              <p className="px-6 py-14 text-center text-sm text-gray-500">결제 내역이 없습니다.</p>
            ) : (
              <table className="ws-records w-full min-w-[860px] text-left text-sm">
                <thead className="bg-gray-100 text-xs text-gray-500">
                  <tr>
                    <th className="px-4 py-3 text-center font-semibold">No.</th>
                    <th className="px-4 py-3 font-semibold">결제일시</th>
                    <th className="px-4 py-3 font-semibold">결제방법</th>
                    <th className="px-4 py-3 font-semibold">서비스 항목</th>
                    <th className="px-4 py-3 text-right font-semibold">결제 금액</th>
                    <th className="px-4 py-3 font-semibold">상태</th>
                    <th className="px-4 py-3 font-semibold">비고</th>
                    <th className="px-4 py-3" />
                  </tr>
                </thead>
                <tbody>
                  {data.orders.slice(0, showCount).map((o, i) => {
                    const st = SERVICE_ORDER_STATUS_LABELS[o.status] ?? { label: o.status, tone: "gray" as Tone };
                    return (
                      <tr key={o.id} className="border-t border-gray-200 text-gray-600 hover:bg-accent-50">
                        <td data-label="No." className="px-4 py-3 text-center text-gray-500">{i + 1}</td>
                        <td data-label="결제일시" className="whitespace-nowrap px-4 py-3 text-gray-500">{o.paid_at ?? o.created_at}</td>
                        <td data-label="결제방법" className="px-4 py-3">
                          <Pill tone={METHOD_TONE[o.method] ?? "gray"}>{SERVICE_PAYMENT_METHOD_LABELS[o.method] ?? o.method}</Pill>
                          {o.test_deposit && <Pill tone="yellow">테스트</Pill>}
                        </td>
                        <td data-label="서비스 항목" className="max-w-[220px] truncate px-4 py-3 text-gray-800">
                          {o.items[0]?.service_name}
                          {o.items.length > 1 && <span className="text-gray-500"> 외 {o.items.length - 1}건</span>}
                        </td>
                        <td data-label="결제 금액" className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900">{o.method === "quote" && o.total_amount === 0 ? "-" : won(o.total_amount)}</td>
                        <td data-label="상태" className="px-4 py-3">
                          <Pill tone={st.tone}>{st.label}</Pill>{o.progress && <> <Pill tone={SERVICE_PROGRESS_LABELS[o.progress].tone}>{SERVICE_PROGRESS_LABELS[o.progress].label}</Pill></>}
                        </td>
                        <td data-label="비고" className="max-w-[260px] truncate px-4 py-3 text-xs text-gray-500">{remarkOf(o)}</td>
                        <td data-label="관리" className="whitespace-nowrap px-4 py-3 text-right">
                          <button type="button" aria-haspopup="dialog" onClick={() => setDetail(o)} className="min-h-10 rounded-full border border-gray-200 px-4 py-1 text-sm font-semibold text-gray-600 hover:bg-accent-50">
                            상세
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          ) : data.giftCards.length === 0 ? (
            <p className="px-6 py-14 text-center text-sm text-gray-500">등록된 상품권이 없습니다.</p>
          ) : (
            <table className="ws-records w-full min-w-[820px] text-left text-sm">
              <thead className="bg-gray-100 text-xs text-gray-500">
                <tr>
                  <th className="px-4 py-3 text-center font-semibold">No.</th>
                  <th className="px-4 py-3 font-semibold">등록일시</th>
                  <th className="px-4 py-3 font-semibold">상품권 종류</th>
                  <th className="px-4 py-3 font-semibold">PIN 번호</th>
                  <th className="px-4 py-3 text-right font-semibold">액면가</th>
                  <th className="px-4 py-3 text-right font-semibold">잔액</th>
                  <th className="px-4 py-3 font-semibold">등록 경로</th>
                  <th className="px-4 py-3 font-semibold">상태</th>
                  <th className="px-4 py-3 font-semibold">유효기간</th>
                </tr>
              </thead>
              <tbody>
                {data.giftCards.slice(0, showCount).map((g, i) => {
                  const st = GIFT_CARD_STATUS_LABELS[g.status] ?? { label: g.status, tone: "gray" as Tone };
                  return (
                    <tr key={g.id} className="border-t border-gray-200 text-gray-600">
                      <td data-label="No." className="px-4 py-3 text-center text-gray-500">{i + 1}</td>
                      <td data-label="등록일시" className="whitespace-nowrap px-4 py-3 text-gray-500">{g.registered_at}</td>
                      <td data-label="상품권 종류" className="px-4 py-3 text-gray-800">{g.brand_label}</td>
                      <td data-label="PIN 번호" className="px-4 py-3 font-mono text-xs text-gray-500">{g.pin_masked}</td>
                      <td data-label="액면가" className="whitespace-nowrap px-4 py-3 text-right">{won(g.face_value)}</td>
                      <td data-label="잔액" className="whitespace-nowrap px-4 py-3 text-right font-semibold text-gray-900">{won(g.balance)}</td>
                      <td data-label="등록 경로" className="px-4 py-3 text-gray-500">{GIFT_CARD_SOURCE_LABELS[g.source] ?? g.source}</td>
                      <td data-label="상태" className="px-4 py-3">
                        <Pill tone={st.tone}>{st.label}</Pill>
                      </td>
                      <td data-label="유효기간" className="whitespace-nowrap px-4 py-3 text-xs text-gray-500">{g.expires_at?.slice(0, 10) ?? "-"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
        {(historyTab === "orders" ? data.orders.length : data.giftCards.length) > showCount && (
          <div className="mt-3 text-center">
            <button type="button" onClick={() => setShowCount((c) => c + 10)} className="rounded-xl border border-gray-200 px-4 py-2 text-sm text-gray-600 hover:bg-accent-50">
              더보기
            </button>
          </div>
        )}
      </section>

      {/* ── 모달: 결제 이용 안내 ── */}
      <Modal open={guideOpen} onClose={() => setGuideOpen(false)} title="결제 이용 안내" wide>
        <div className="space-y-5 text-sm text-gray-600">
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-xl bg-gray-100 p-4">
              <div className="flex items-center gap-2 font-bold text-gray-900">
                <Ico.Bank size={18} /> {bankTitle}
              </div>
              <p className="mt-2 text-[13px] leading-relaxed">
                {settings.test_deposit ? "테스트 계좌에는 실제로 송금하지 마세요. 관리자가 테스트 입금을 확인하면 완료됩니다." : "신청 후 안내되는 계좌로 입금해 주세요. 관리자가 입금을 확인하면 결제가 완료됩니다."} 입금 기한은 신청 후 {settings.deposit_deadline_hours}시간입니다.
              </p>
            </div>
            <div className="rounded-xl bg-gray-100 p-4">
              <div className="flex items-center gap-2 font-bold text-gray-900">
                <Ico.Gift size={18} /> 상품권 결제
              </div>
              <p className="mt-2 text-[13px] leading-relaxed">
                {settings.gift_card_purchase_enabled ? "테스트 상품권을 구매하거나 발급받은 PIN을 등록해 주세요." : "보유한 상품권의 PIN을 등록해 주세요."} 여러 장을 함께 사용할 수 있으며, 남은 잔액은 상품권에 보관됩니다.
              </p>
            </div>
          </div>
          <div>
            <div className="mb-2 font-bold text-gray-900">이용 절차</div>
            <ol className="grid gap-2 sm:grid-cols-4">
              {["서비스 선택", "결제 수단 선택", "입금 또는 상품권 사용", "결제 완료 · 서비스 진행"].map((s, i) => (
                <li key={s} className="rounded-xl border border-gray-200 px-3 py-2 text-[13px]">
                  <span className="mr-1 font-black text-accent-700">{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </div>
          <InfoList
            items={[
              "쇼츠 커머스 광고, 풀케어 패키지는 견적 요청으로 접수되며 담당자가 확정 금액을 안내합니다. 확정된 견적은 계좌이체로 결제할 수 있습니다.",
              "입금 대기 중인 주문은 결제 내역에서 직접 취소할 수 있습니다.",
              "결제 완료 후 취소·환불은 서비스 진행 상황에 따라 이용약관 기준으로 처리됩니다.",
              "서비스 이용대금은 실제 서비스 이용에 따른 대금이며, 거래 근거 없는 입금은 제한됩니다.",
            ]}
          />
          {settings.notice && <p className="whitespace-pre-line rounded-xl border border-accent-400/20 bg-accent-400/[0.06] p-4 text-[13px] text-accent-700">{settings.notice}</p>}
          <a href="/terms" target="_blank" className="inline-block text-[13px] font-semibold text-accent-700 underline">
            서비스 이용약관 전문 보기
          </a>
        </div>
      </Modal>

      {/* ── 모달: 상품권 구매 확인 ── */}
      <Modal open={buyConfirm} onClose={() => setBuyConfirm(false)} title="상품권 구매">
        <div className="space-y-4">
          <div className="rounded-xl bg-gray-100 p-4">
            <div className="flex items-center justify-between text-sm text-gray-500">
              <span>상품권</span>
              <span className="font-semibold text-gray-900">{brandLabel}</span>
            </div>
            <div className="mt-2 flex items-center justify-between text-sm text-gray-500">
              <span>결제 금액</span>
              <span className="text-xl font-black text-gray-900">{won(buyAmount)}</span>
            </div>
          </div>
          <InfoList
            tone="amber"
            items={["구매한 상품권은 내 계정에 자동 등록되며, PIN 번호는 구매 직후 1회만 표시됩니다.", "결제 연동 준비 중으로 현재는 테스트 결제로 처리됩니다."]}
          />
          <div className="grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setBuyConfirm(false)} className="h-11 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-accent-50">
              취소
            </button>
            <button type="button" onClick={buyGiftCard} disabled={pending} className="h-11 brand-primary text-sm disabled:opacity-40">
              {busy === "buy" ? "결제 중..." : `${won(buyAmount)} 결제하기`}
            </button>
          </div>
        </div>
      </Modal>

      {/* ── 모달: 상품권 구매 완료 ── */}
      <Modal open={!!purchased} onClose={() => setPurchased(null)} title="상품권 구매 완료">
        {purchased && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-gradient-to-br from-accent-700 to-accent-800 p-4 text-white sm:p-5">
              <div className="flex items-center justify-between text-sm font-bold">
                <span>{purchased.brand_label} · 테스트</span>
                <Ico.Gift size={20} />
              </div>
              <div className="mt-3 text-2xl font-black">{won(purchased.face_value)}</div>
              <div className="mt-3 select-all break-all font-mono text-base font-bold sm:text-lg sm:tracking-wider">{purchased.pin}</div>
              {purchased.expires_at && <div className="mt-1 text-xs font-semibold opacity-70">유효기간 {purchased.expires_at.slice(0, 10)}까지</div>}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-[13px] text-gray-500">
              <span>PIN 번호는 지금만 확인할 수 있습니다. 필요하면 복사해두세요.</span>
              <CopyButton text={purchased.pin} label="PIN 복사" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setPurchased(null)} className="h-11 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-accent-50">
                닫기
              </button>
              <button
                type="button"
                onClick={() => {
                  const p = purchased;
                  setApplied((prev) => (prev.some((x) => x.id === p.id) ? prev : [...prev, { id: p.id, brand: p.brand, brand_label: p.brand_label, balance: p.balance, face_value: p.face_value, pin_masked: p.pin_masked }]));
                  setPurchased(null);
                  setGiftMode("owned");
                  notify(true, "구매한 상품권을 이번 결제에 적용했습니다.");
                }}
                className="h-11 brand-primary text-sm"
              >
                바로 결제에 적용
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* ── 모달: 결제 결과 ── */}
      <Modal open={!!result} onClose={() => setResult(null)}>
        {result && <ResultView method={result.method} s={result.summary} onClose={() => setResult(null)} />}
      </Modal>

      {/* ── 모달: 주문 상세 ── */}
      <Modal open={!!detail} onClose={() => setDetail(null)} title="결제 상세" wide>
        {detail && <DetailView o={detail} onCancel={() => setCancelTarget(detail)} />}
      </Modal>

      {/* ── 모달: 취소 확인 ── */}
      <Modal open={!!cancelTarget} onClose={() => setCancelTarget(null)} title="주문 취소">
        {cancelTarget && (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              주문번호 <b className="font-mono text-gray-900">{cancelTarget.order_no}</b>을(를) 취소하시겠습니까?
              {cancelTarget.method === "bank_transfer" && !cancelTarget.test_deposit && " 취소 후에는 입금하지 마세요."}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setCancelTarget(null)} className="h-11 rounded-xl border border-gray-200 text-sm font-semibold text-gray-600 hover:bg-accent-50">
                닫기
              </button>
              <button type="button" onClick={confirmCancel} disabled={pending} className="h-11 rounded-xl bg-red-500 text-sm font-extrabold text-white hover:bg-red-600 disabled:opacity-40">
                {busy === "cancel" ? "취소 중..." : "주문 취소"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

function remarkOf(o: OrderView): string {
  if (o.status === "awaiting_deposit") return `입금기한 ${o.deposit_deadline ?? "-"}`;
  if (o.status === "cancelled" || o.status === "refunded") return o.cancel_reason ?? "-";
  if (o.status === "expired") return "입금 기한 만료";
  if (o.method === "gift_card" && o.gift_card_usages.length) {
    const u = o.gift_card_usages[0];
    return `${u.brand_label} (PIN: ${u.pin_masked})${o.gift_card_usages.length > 1 ? ` 외 ${o.gift_card_usages.length - 1}장` : ""}`;
  }
  if (o.status === "quote_requested") return o.admin_notice ?? "담당자 견적 안내 예정";
  return "-";
}

function ResultView({ method, s, onClose }: { method: Method; s: OrderSummary; onClose: () => void }) {
  const isQuote = s.status === "quote_requested";
  const awaiting = s.status === "awaiting_deposit";
  return (
    <div className="space-y-5 text-center">
      <div className={cn("mx-auto flex h-14 w-14 items-center justify-center rounded-full", awaiting ? "bg-accent-50 text-accent-700" : isQuote ? "bg-blue-50 text-blue-700" : "bg-green-50 text-green-700")}>
        {awaiting ? <Ico.Clock size={28} /> : <Ico.CheckCircle size={28} />}
      </div>
      <div>
        <h3 className="text-xl font-black text-gray-900">{s.test_deposit ? "테스트 가상계좌가 발급됐어요" : awaiting ? "입금을 기다리고 있어요" : isQuote ? "견적 요청이 접수되었어요" : "결제가 완료되었어요"}</h3>
        <p className="mt-1 font-mono text-xs text-gray-500">주문번호 {s.order_no}</p>
      </div>

      {awaiting && (
        <div className="space-y-2 rounded-xl bg-gray-100 p-4 text-left text-sm">
          {s.test_deposit && <p className="rounded-xl bg-accent-50 p-3 font-semibold text-accent-700">실제로 송금하지 마세요. 관리자가 테스트 입금을 확인하면 결제가 완료됩니다.</p>}
          <Row k="입금 금액" v={<span className="text-lg font-black text-accent-700">{won(s.total_amount)}</span>} />
          <Row k="입금 은행" v={s.bank_name} />
          <Row k="계좌번호" v={<span className="flex flex-wrap items-center justify-end gap-2"><span className="break-all font-mono font-bold text-gray-900">{s.account_no}</span>{s.account_no && !s.test_deposit && <CopyButton text={s.account_no.replace(/-/g, "")} />}</span>} />
          <Row k="예금주" v={s.account_holder} />
          <Row k="입금 기한" v={<span className="text-red-700">{s.deposit_deadline ? kstLabel(s.deposit_deadline) : "-"}</span>} />
        </div>
      )}

      {method === "gift_card" && s.status === "paid" && (
        <div className="space-y-2 rounded-xl bg-gray-100 p-4 text-left text-sm">
          <Row k="결제 금액" v={<span className="text-lg font-black text-gray-900">{won(s.total_amount)}</span>} />
          {s.gift_card_usages?.map((u, i) => (
            <Row key={i} k={`${u.brand} ${u.pin_masked.slice(-4)}`} v={`-${won(u.amount)}`} />
          ))}
        </div>
      )}

      {s.quote_order_no && !isQuote && <p className="text-[13px] text-blue-700">견적 서비스는 별도 주문({s.quote_order_no})으로 접수되었습니다.</p>}

      <button type="button" onClick={onClose} className="h-11 w-full brand-primary text-sm">
        확인
      </button>
    </div>
  );
}

function kstLabel(iso: string) {
  return new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="shrink-0 text-gray-500">{k}</span>
      <span className="min-w-0 text-right text-gray-800 [overflow-wrap:anywhere]">{v ?? "-"}</span>
    </div>
  );
}

const RECEIPT_LABELS: Record<string, string> = { none: "미발행", income: "소득공제", expense: "지출증빙" };

function DetailView({ o, onCancel }: { o: OrderView; onCancel: () => void }) {
  const st = SERVICE_ORDER_STATUS_LABELS[o.status] ?? { label: o.status, tone: "gray" as Tone };
  return (
    <div className="space-y-5 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        <span className="font-mono text-gray-600">{o.order_no}</span>
        <Pill tone={METHOD_TONE[o.method] ?? "gray"}>{SERVICE_PAYMENT_METHOD_LABELS[o.method] ?? o.method}</Pill>
        <Pill tone={st.tone}>{st.label}</Pill>
        {o.progress && <Pill tone={SERVICE_PROGRESS_LABELS[o.progress].tone}>{SERVICE_PROGRESS_LABELS[o.progress].label}</Pill>}
        {o.test_deposit && <Pill tone="yellow">테스트 입금</Pill>}
      </div>

      <div className="overflow-x-auto rounded-xl border border-gray-200">
        <table className="ws-records w-full min-w-[480px] text-left text-[13px]">
          <thead className="bg-gray-100 text-gray-500">
            <tr>
              <th className="px-3 py-2 font-semibold">서비스</th>
              <th className="px-3 py-2 font-semibold">옵션</th>
              <th className="px-3 py-2 text-right font-semibold">단가 × 수량</th>
              <th className="px-3 py-2 text-right font-semibold">금액</th>
            </tr>
          </thead>
          <tbody>
            {o.items.map((it, i) => (
              <tr key={i} className="border-t border-gray-200 text-gray-600">
                <td data-label="서비스" className="px-3 py-2">
                  {it.service_name}
                  {it.note && <div className="mt-0.5 text-xs text-gray-500">{it.note}</div>}
                </td>
                <td data-label="옵션" className="px-3 py-2 text-gray-500">{it.option_label ?? "-"}</td>
                <td data-label="단가 × 수량" className="whitespace-nowrap px-3 py-2 text-right text-gray-500">{it.is_quote ? "견적" : `${won(it.unit_price)} × ${it.quantity}${it.unit_label}`}</td>
                <td data-label="금액" className="whitespace-nowrap px-3 py-2 text-right font-semibold text-gray-900">{it.is_quote ? "-" : won(it.amount)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex items-center justify-end gap-4 border-t border-gray-200 bg-gray-50 px-3 py-3">
          <span className="text-gray-500">합계</span>
          <strong className="text-base text-gray-900">{o.total_amount ? won(o.total_amount) : "-"}</strong>
        </div>
      </div>

      <div className="space-y-2 rounded-xl bg-gray-100 p-4">
        <Row k="신청일시" v={o.created_at} />
        {o.paid_at && <Row k="결제일시" v={o.paid_at} />}
        {o.virtual_account && (
          <>
            {o.test_deposit && <p className="font-semibold text-accent-700">테스트 가상계좌입니다. 실제로 송금하지 마세요.</p>}
            <Row k="입금 계좌" v={<span className="flex flex-wrap items-center justify-end gap-2"><span>{o.virtual_account.bank_name} <span className="font-mono">{o.virtual_account.account_no}</span></span>{o.status === "awaiting_deposit" && !o.test_deposit && <CopyButton text={o.virtual_account.account_no.replace(/-/g, "")} />}</span>} />
            <Row k="예금주" v={o.virtual_account.account_holder} />
            <Row k="입금자명" v={o.depositor_name} />
            {o.deposit_deadline && <Row k="입금 기한" v={o.deposit_deadline} />}
            {o.cash_receipt && <Row k="현금영수증" v={`${RECEIPT_LABELS[o.cash_receipt.type] ?? "-"}${o.cash_receipt.identifier ? ` (${o.cash_receipt.identifier.replace(/^(\d{3})\d+(\d{4})$/, "$1****$2")})` : ""}`} />}
          </>
        )}
        {o.gift_card_usages.map((u, i) => (
          <Row key={i} k={i === 0 ? "사용 상품권" : ""} v={`${u.brand_label} ${u.pin_masked} · ${won(u.amount)}`} />
        ))}
        {o.memo && <Row k="요청사항" v={<span className="whitespace-pre-line">{o.memo}</span>} />}
        {o.admin_notice && <Row k="담당자 안내" v={<span className="whitespace-pre-line text-blue-700">{o.admin_notice}</span>} />}
        {o.progress_note && <Row k="진행 안내" v={<span className="whitespace-pre-line text-blue-700">{o.progress_note}</span>} />}
        {o.cancel_reason && <Row k="취소 사유" v={o.cancel_reason} />}
      </div>

      {(o.status === "awaiting_deposit" || o.status === "quote_requested") && (
        <button type="button" onClick={onCancel} className="h-10 w-full rounded-xl border border-red-500/40 text-sm font-semibold text-red-700 hover:bg-red-50">
          {o.status === "quote_requested" ? "견적 요청 취소" : "주문 취소"}
        </button>
      )}
    </div>
  );
}
