"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { BRAND_NAME } from "@/lib/brand";
import { cn } from "@/lib/cn";
import type { ServicePaymentSettings } from "@/lib/schema";
import {
  DEFAULT_GIFT_CARD_AMOUNTS,
  GIFT_CARD_BRANDS,
  GIFT_CARD_SOURCE_LABELS,
  GIFT_CARD_STATUS_LABELS,
  SERVICE_ORDER_STATUS_LABELS,
  SERVICE_PAYMENT_METHOD_LABELS,
  SERVICE_PROGRESS_LABELS,
} from "@/lib/service-payment/catalog";
import {
  adminCancelServiceOrderAction,
  adminConfirmDepositAction,
  adminIssueGiftCardsAction,
  adminQuoteServiceOrderAction,
  adminRefundServiceOrderAction,
  adminSaveServicePaymentSettingsAction,
  adminSetServiceProgressAction,
  adminRefundGiftCardAction,
  adminVoidGiftCardAction,
} from "@/lib/actions/service-payment-actions";
import { CopyButton, Ico, InfoList, Modal, won } from "@/components/service-payment/ui";
import { AdminFilters } from "../filters";
import { PageHeader, StatCard } from "@/components/ui";

export interface AdminOrderRow {
  id: string;
  order_no: string;
  user: string;
  method: string;
  status: string;
  total_amount: number;
  items: string[];
  notes: string[];
  created_at: string;
  paid_at: string | null;
  deposit_deadline: string | null;
  test_deposit: boolean;
  account: string | null;
  depositor_name: string | null;
  deposited_amount: number | null;
  cash_receipt: string | null;
  gift_cards: string[];
  memo: string | null;
  admin_memo: string | null;
  progress: string | null;
  progress_note: string | null;
  cancel_reason: string | null;
}

export interface AdminCardRow {
  id: string;
  /** 구매한 뒤 쓰지 않아 환불할 수 있는지 */
  refundable: boolean;
  brand_label: string;
  pin_masked: string;
  face_value: number;
  balance: number;
  status: string;
  source: string;
  owner: string;
  created_at: string;
  expires_at: string | null;
}

type Tone = "gray" | "green" | "yellow" | "red" | "blue" | "purple";
const toneCls: Record<Tone, string> = {
  gray: "bg-gray-100 text-gray-600",
  green: "bg-green-50 text-green-700",
  yellow: "bg-accent-50 text-accent-700",
  red: "bg-red-50 text-red-700",
  blue: "bg-blue-50 text-blue-700",
  purple: "bg-purple-50 text-purple-700",
};
const Pill = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <span className={cn("inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold", toneCls[tone])}>{children}</span>
);
const inputCls = "h-11 w-full rounded-xl border border-gray-200 bg-gray-50 px-3 text-sm text-gray-900 placeholder:text-gray-500 focus:border-accent-400/60 focus:outline-none";

type ActionKind = "confirm" | "cancel" | "refund" | "quote" | "progress";

export function AdminServicePaymentsClient({
  initialQuery,
  orders,
  cards,
  settings,
  stats,
  webhookConfigured,
  providers,
}: {
  initialQuery: string;
  orders: AdminOrderRow[];
  cards: AdminCardRow[];
  settings: ServicePaymentSettings;
  stats: { awaitingCount: number; awaitingAmount: number; monthPaid: number; quoteCount: number; giftBalance: number };
  webhookConfigured: boolean;
  providers: { va: string; gift: string; pay: string; mail: string };
}) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [tab, setTab] = useState<"orders" | "cards" | "settings">("orders");
  const [flash, setFlash] = useState<{ ok: boolean; text: string } | null>(null);

  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [q, setQ] = useState(initialQuery);
  const [action, setAction] = useState<{ kind: ActionKind; order: AdminOrderRow } | null>(null);
  const [amountInput, setAmountInput] = useState("");
  const [textInput, setTextInput] = useState("");
  const [progressInput, setProgressInput] = useState("received");

  const issueBrands = GIFT_CARD_BRANDS.filter((b) => settings.gift_card_brands.includes(b.key));
  const [issue, setIssue] = useState({ brand: "", amount: String(settings.gift_card_purchase_amounts[0] ?? 10000), count: "1" });
  const issueBrand = issueBrands.find((b) => b.key === issue.brand) ?? issueBrands[0];
  const [issued, setIssued] = useState<{ pin: string; pin_masked: string }[] | null>(null);
  const [voidTarget, setVoidTarget] = useState<AdminCardRow | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminCardRow | null>(null);

  const [form, setForm] = useState({ ...settings, amountsText: settings.gift_card_purchase_amounts.join(", ") });

  const notify = (ok: boolean, text: string) => setFlash({ ok, text });
  const run = (fn: () => Promise<{ ok: boolean; message: string }>, after?: () => void) =>
    start(async () => {
      const r = await fn();
      notify(r.ok, r.message);
      if (r.ok) after?.();
      router.refresh();
    });

  const filtered = useMemo(() => {
    const kw = q.trim().toLowerCase();
    return orders.filter(
      (o) =>
        (statusFilter === "all" || o.status === statusFilter) &&
        (!kw || o.order_no.toLowerCase().includes(kw) || o.user.toLowerCase().includes(kw) || (o.depositor_name ?? "").toLowerCase().includes(kw))
    );
  }, [orders, statusFilter, q]);

  const openAction = (kind: ActionKind, order: AdminOrderRow) => {
    setAction({ kind, order });
    setAmountInput(kind === "confirm" ? String(order.total_amount) : "");
    setTextInput(kind === "progress" ? order.progress_note ?? "" : "");
    setProgressInput(order.progress ?? "received");
  };

  const submitAction = () => {
    if (!action) return;
    const { kind, order } = action;
    const amt = Number(amountInput.replace(/\D/g, ""));
    const close = () => setAction(null);
    if (kind === "confirm") run(() => adminConfirmDepositAction(order.id, amt), close);
    if (kind === "cancel") run(() => adminCancelServiceOrderAction(order.id, textInput), close);
    if (kind === "refund") run(() => adminRefundServiceOrderAction(order.id, textInput), close);
    if (kind === "quote") run(() => adminQuoteServiceOrderAction(order.id, amt, textInput), close);
    if (kind === "progress") run(() => adminSetServiceProgressAction(order.id, progressInput, textInput), close);
  };

  const submitIssue = () =>
    start(async () => {
      if (!issueBrand) return;
      const r = await adminIssueGiftCardsAction({ brand: issueBrand.key, amount: Number(issue.amount), count: Number(issue.count) });
      notify(r.ok, r.message);
      if (r.ok && r.data) setIssued(r.data);
      router.refresh();
    });

  const saveSettings = () => {
    const amounts = form.amountsText
      .split(/[,\s]+/)
      .map((s) => Number(s.replace(/\D/g, "")))
      .filter((n) => n > 0);
    const { amountsText: _omit, ...rest } = form;
    void _omit;
    run(() =>
      adminSaveServicePaymentSettingsAction({
        ...rest,
        deposit_deadline_hours: Number(form.deposit_deadline_hours),
        gift_card_purchase_amounts: amounts,
        notice: form.notice?.trim() ? form.notice : null,
      })
    );
  };

  const ACTION_TITLES: Record<ActionKind, string> = { confirm: "입금 확인", cancel: "주문 취소", refund: "환불 처리", quote: "견적 확정", progress: "작업 진행" };

  return (
    <div className="space-y-6">
      <PageHeader title="서비스 이용대금 관리" description="계좌이체(가상계좌) 입금 확인, 견적 확정, 상품권 발행 및 결제 설정" />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label={`입금 대기 ${stats.awaitingCount}건`} value={won(stats.awaitingAmount)} accent="yellow" />
        <StatCard label="이번 달 결제 완료" value={won(stats.monthPaid)} accent="purple" />
        <StatCard label="견적 대기" value={`${stats.quoteCount}건`} accent="pink" />
        <StatCard label="사용 가능 상품권 잔액" value={won(stats.giftBalance)} accent="gray" />
      </div>

      {flash && (
        <div className={cn("flex items-start gap-2 rounded-xl border px-4 py-3 text-sm", flash.ok ? "border-green-500/30 bg-green-50 text-green-700" : "border-red-500/30 bg-red-50 text-red-700")}>
          <span className="flex-1">{flash.text}</span>
          <button type="button" onClick={() => setFlash(null)} aria-label="닫기">
            <Ico.X size={16} />
          </button>
        </div>
      )}

      <AdminFilters label="이용대금 관리" options={[
        { label: "주문 관리", count: orders.length, active: tab === "orders", onSelect: () => setTab("orders") },
        { label: "상품권 관리", count: cards.length, active: tab === "cards", onSelect: () => setTab("cards") },
        { label: "결제 설정", active: tab === "settings", onSelect: () => setTab("settings") },
      ]} />

      {tab === "orders" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {["all", "awaiting_deposit", "quote_requested", "paid", "expired", "cancelled", "refunded"].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                aria-pressed={statusFilter === s}
                className={cn("min-h-10 rounded-full border bg-white px-3 py-1.5 text-[13px] font-semibold", statusFilter === s ? "border-accent-400 bg-accent-50 text-accent-700" : "border-gray-200 text-gray-500")}
              >
                {s === "all" ? "전체" : SERVICE_ORDER_STATUS_LABELS[s]?.label}
                <span className="ml-1 opacity-60">{s === "all" ? orders.length : orders.filter((o) => o.status === s).length}</span>
              </button>
            ))}
            <input type="search" aria-label="주문 검색" value={q} onChange={(e) => setQ(e.target.value)} placeholder="주문번호 · 회원 · 입금자명 검색" className={cn(inputCls, "ml-auto w-full sm:w-64")} />
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-gray-200 py-14 text-center text-sm text-gray-500">해당하는 주문이 없습니다.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((o) => {
                const st = SERVICE_ORDER_STATUS_LABELS[o.status] ?? { label: o.status, tone: "gray" as Tone };
                return (
                  <div key={o.id} className="rounded-2xl border border-gray-200 bg-white p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-gray-900">{o.order_no}</span>
                      <Pill tone={o.method === "gift_card" ? "green" : o.method === "quote" ? "purple" : "blue"}>{SERVICE_PAYMENT_METHOD_LABELS[o.method] ?? o.method}</Pill>
                      <Pill tone={st.tone}>{st.label}</Pill>
                      {o.progress && <Pill tone={SERVICE_PROGRESS_LABELS[o.progress].tone}>{SERVICE_PROGRESS_LABELS[o.progress].label}</Pill>}
                      {o.test_deposit && <Pill tone="yellow">테스트 입금</Pill>}
                      <span className="text-xs text-gray-500">{o.created_at}</span>
                      <span className="ml-auto text-lg font-black text-gray-900">{o.total_amount ? won(o.total_amount) : "-"}</span>
                    </div>
                    <div className="mt-2 grid gap-x-6 gap-y-1 text-[13px] text-gray-600 md:grid-cols-2">
                      <div>회원: <span className="text-gray-800">{o.user}</span></div>
                      {o.account && <div>입금계좌: <span className="font-mono text-gray-800">{o.account}</span> · 입금자 <span className="text-gray-800">{o.depositor_name ?? "-"}</span></div>}
                      {o.deposit_deadline && o.status === "awaiting_deposit" && <div>입금기한: <span className="text-accent-700">{o.deposit_deadline}</span></div>}
                      {o.paid_at && <div>결제일시: {o.paid_at}</div>}
                      {o.deposited_amount != null && o.deposited_amount !== o.total_amount && <div className="text-red-700">실입금액: {won(o.deposited_amount)}</div>}
                      {o.cash_receipt && <div>현금영수증: {o.cash_receipt}</div>}
                      {o.gift_cards.length > 0 && <div>상품권: {o.gift_cards.join(" / ")}</div>}
                      {o.cancel_reason && <div>사유: {o.cancel_reason}</div>}
                    </div>
                    <ul className="mt-2 space-y-0.5 text-[13px] text-gray-600">
                      {o.items.map((it, i) => (
                        <li key={i}>· {it}</li>
                      ))}
                    </ul>
                    {o.progress_note && <p className="mt-2 whitespace-pre-line rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">진행 안내: {o.progress_note}</p>}
                    {(o.notes.length > 0 || o.memo || o.admin_memo) && (
                      <div className="mt-2 space-y-1 rounded-lg bg-gray-50 px-3 py-2 text-xs text-gray-500">
                        {o.notes.map((n, i) => <div key={i}>요청: {n}</div>)}
                        {o.memo && <div>요청사항: {o.memo}</div>}
                        {o.admin_memo && <div className="whitespace-pre-line text-blue-700">관리자 메모: {o.admin_memo}</div>}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(o.status === "awaiting_deposit" || o.status === "expired") && (
                        <button type="button" onClick={() => openAction("confirm", o)} className="brand-primary min-h-11 px-4 text-sm">입금 확인</button>
                      )}
                      {o.status === "quote_requested" && (
                        <button type="button" onClick={() => openAction("quote", o)} className="brand-primary min-h-11 px-4 text-sm">견적 확정</button>
                      )}
                      {["awaiting_deposit", "quote_requested", "expired"].includes(o.status) && (
                        <button type="button" onClick={() => openAction("cancel", o)} className="min-h-11 rounded-full border border-gray-200 px-3 text-sm font-semibold text-gray-600 hover:bg-accent-50">취소</button>
                      )}
                      {o.status === "paid" && (
                        <button type="button" onClick={() => openAction("progress", o)} className="brand-primary min-h-11 px-4 text-sm">작업 진행 변경</button>
                      )}
                      {o.status === "paid" && (
                        <button type="button" onClick={() => openAction("refund", o)} className="min-h-11 rounded-full border border-red-500/40 px-3 text-sm font-semibold text-red-700 hover:bg-red-50">환불</button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {tab === "cards" && (
        <div className="space-y-4">
          <div className="ws-card space-y-4 border border-gray-200 bg-white p-4 sm:p-5">
            <div>
              <h3 className="flex items-center gap-2 font-bold text-gray-900"><Ico.Gift className="text-accent-600" />상품권 발행</h3>
              <p className="mt-1 text-[13px] text-gray-600">{BRAND_NAME}에서 사용할 PIN을 발행합니다. PIN 원본은 발행 직후 한 번만 표시됩니다.</p>
              {(!issueBrand || !settings.gift_card_enabled) && <p className="mt-2 text-sm text-accent-700">결제 설정에서 상품권 결제와 사용할 상품권 종류를 선택해 주세요.</p>}
            </div>
            <fieldset disabled={pending || !issueBrand} className="grid min-w-0 grid-cols-[minmax(0,1fr)_5rem] gap-3 text-sm font-semibold text-gray-700 sm:grid-cols-[minmax(0,1fr)_9rem_5rem_auto]">
              <label className="col-span-2 min-w-0 sm:col-span-1">
                <span className="mb-1.5 block">상품권 종류</span>
                <select aria-label="상품권 종류" value={issueBrand?.key ?? ""} onChange={(e) => setIssue({ ...issue, brand: e.target.value })} className={cn(inputCls, "[&>option]:bg-white")}>
                  {issueBrands.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
                </select>
              </label>
              <label className="min-w-0">
                <span className="mb-1.5 block">상품권 금액(원)</span>
                <input value={issue.amount} onChange={(e) => setIssue({ ...issue, amount: e.target.value.replace(/\D/g, "") })} placeholder="1천~100만원" inputMode="numeric" className={inputCls} />
              </label>
              <label className="min-w-0">
                <span className="mb-1.5 block">발행 수량</span>
                <input value={issue.count} onChange={(e) => setIssue({ ...issue, count: e.target.value.replace(/\D/g, "") })} placeholder="1~50장" inputMode="numeric" className={inputCls} />
              </label>
              <div className="col-span-full grid grid-cols-2 gap-2 sm:row-start-2 sm:flex sm:flex-wrap">
                {settings.gift_card_purchase_amounts.map((amount) => (
                  <button key={amount} type="button" aria-pressed={Number(issue.amount) === amount} onClick={() => setIssue({ ...issue, amount: String(amount) })}
                    className="min-h-11 rounded-full border border-gray-200 px-2 text-[13px] aria-pressed:border-accent-400 aria-pressed:bg-accent-50 aria-pressed:text-accent-700 sm:px-4">{won(amount)}</button>
                ))}
              </div>
              <button type="button" onClick={submitIssue} disabled={pending || !issueBrand} className="brand-primary col-span-full min-h-11 self-end px-5 text-sm disabled:opacity-40 sm:col-span-1 sm:col-start-4 sm:row-start-1">{pending ? "발행 중…" : "발행"}</button>
            </fieldset>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-gray-200 bg-white">
            {cards.length === 0 ? (
              <p className="py-14 text-center text-sm text-gray-500">발행된 상품권이 없습니다.</p>
            ) : (
              <table className="ws-records w-full text-left text-sm">
                <thead className="text-xs text-gray-500">
                  <tr>
                    {["발행일시", "종류", "PIN", "액면가", "잔액", "경로", "소유 회원", "상태", "유효기간", ""].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {cards.map((c) => {
                    const st = GIFT_CARD_STATUS_LABELS[c.status] ?? { label: c.status, tone: "gray" as Tone };
                    return (
                      <tr key={c.id} className="border-t border-gray-200 text-gray-600">
                        <td data-label="발행일시" className="whitespace-nowrap px-4 py-2.5 text-gray-500">{c.created_at}</td>
                        <td data-label="종류" className="px-4 py-2.5">{c.brand_label}</td>
                        <td data-label="PIN" className="px-4 py-2.5 font-mono text-xs">{c.pin_masked}</td>
                        <td data-label="액면가" className="px-4 py-2.5">{won(c.face_value)}</td>
                        <td data-label="잔액" className="px-4 py-2.5 font-semibold text-gray-900">{won(c.balance)}</td>
                        <td data-label="경로" className="px-4 py-2.5 text-gray-500">{GIFT_CARD_SOURCE_LABELS[c.source] ?? c.source}</td>
                        <td data-label="소유 회원" className="lg:max-w-[200px] lg:truncate px-4 py-2.5 text-gray-500">{c.owner}</td>
                        <td data-label="상태" className="px-4 py-2.5"><Pill tone={st.tone}>{st.label}</Pill></td>
                        <td data-label="유효기간" className="whitespace-nowrap px-4 py-2.5 text-xs text-gray-500">{c.expires_at?.slice(0, 10) ?? "-"}</td>
                        <td data-label="관리" className="px-4 py-2.5 text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                          {c.refundable && (
                            <button type="button" onClick={() => setRefundTarget(c)} className="min-h-10 whitespace-nowrap rounded-full border border-gray-300 px-3 py-1 text-xs text-gray-700 hover:bg-accent-50">구매 환불</button>
                          )}
                          {c.status !== "void" && (
                            <button type="button" onClick={() => setVoidTarget(c)} className="min-h-10 rounded-full border border-red-500/40 px-3 py-1 text-xs text-red-700 hover:bg-red-50">사용 중지</button>
                          )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {tab === "settings" && (
        <div className="grid gap-4 xl:grid-cols-[1fr_340px]">
          <div className="space-y-5 rounded-2xl border border-gray-200 bg-white p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["bank_transfer_enabled", "계좌이체 결제 사용"],
                  ["gift_card_enabled", "상품권 결제 사용"],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="flex cursor-pointer items-center justify-between rounded-xl border border-gray-200 px-4 py-3 text-sm text-gray-800">
                  {l}
                  <input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} className="h-4 w-4 accent-accent-400" />
                </label>
              ))}
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-gray-600">회사 입금 계좌번호</span>
              <input value={form.deposit_account_no} onChange={(e) => setForm({ ...form, deposit_account_no: e.target.value })} placeholder="예: 110-000-000000" className={inputCls} />
              <span className="mt-1 block text-xs text-gray-500">온라인 결제를 연동하기 전까지 회원에게 이 계좌를 안내합니다. 입금은 결제 내역과 이용대금 화면에서 확인해 주세요.</span>
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="mb-1 block text-gray-600">은행</span>
                <input value={form.virtual_account_bank} onChange={(e) => setForm({ ...form, virtual_account_bank: e.target.value })} className={inputCls} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-gray-600">예금주 표기</span>
                <input value={form.account_holder} onChange={(e) => setForm({ ...form, account_holder: e.target.value })} className={inputCls} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-gray-600">입금 기한 (시간)</span>
                <input value={String(form.deposit_deadline_hours)} onChange={(e) => setForm({ ...form, deposit_deadline_hours: Number(e.target.value.replace(/\D/g, "")) || 0 })} inputMode="numeric" className={inputCls} />
              </label>
            </div>
            <div>
              <span className="mb-1.5 block text-sm text-gray-600">사용 가능 상품권</span>
              <div className="flex flex-wrap gap-2">
                {GIFT_CARD_BRANDS.map((b) => {
                  const on = form.gift_card_brands.includes(b.key);
                  return (
                    <button
                      key={b.key}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setForm({ ...form, gift_card_brands: on ? form.gift_card_brands.filter((x) => x !== b.key) : [...form.gift_card_brands, b.key] })}
                      className={cn("min-h-10 rounded-full border bg-white px-3 py-1.5 text-[13px] font-semibold", on ? "border-accent-400 bg-accent-50 text-accent-700" : "border-gray-200 text-gray-500")}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-gray-600">상품권 구매 금액 (쉼표로 구분)</span>
              <input value={form.amountsText} onChange={(e) => setForm({ ...form, amountsText: e.target.value })} className={inputCls} placeholder={DEFAULT_GIFT_CARD_AMOUNTS.join(", ")} />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-gray-600">결제 이용 안내 추가 문구</span>
              <textarea value={form.notice ?? ""} onChange={(e) => setForm({ ...form, notice: e.target.value })} rows={3} className={cn(inputCls, "h-auto py-2")} />
            </label>
            <button type="button" onClick={saveSettings} disabled={pending} className="brand-primary min-h-11 w-full px-6 text-sm sm:w-auto disabled:opacity-40">설정 저장</button>
          </div>

          <div className="space-y-3 rounded-2xl border border-gray-200 bg-white p-5 text-sm">
            <h3 className="font-bold text-gray-900">결제 연동 상태</h3>
            {(
              [
                ["온라인 결제", providers.pay],
                ["가상계좌", providers.va],
                ["상품권", providers.gift],
                ["안내 메일", providers.mail],
              ] as const
            ).map(([l, v]) => (
              <div key={l} className="flex items-center justify-between gap-2">
                <span className="text-gray-600">{l}</span>
                <span className="flex items-center gap-2">
                  <Pill tone={v === "토스페이먼츠" || v === "설정됨" ? "green" : "yellow"}>{v}</Pill>
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2">
              <span className="text-gray-600">입금 통보 웹훅</span>
              <Pill tone={webhookConfigured ? "green" : "gray"}>{webhookConfigured ? "설정됨" : "미설정"}</Pill>
            </div>
            <div className="rounded-lg bg-gray-50 p-3 font-mono text-[11px] text-gray-500">
              POST /api/webhooks/service-payment/deposit
              <div className="mt-2"><CopyButton text="/api/webhooks/service-payment/deposit" label="경로 복사" /></div>
            </div>
            <InfoList items={["토스페이먼츠와 계약한 뒤 서버에 키 두 개를 설정하면 카드 결제가 켜집니다. 방법은 README의 공개 전 설정에 있습니다.", "서버에 서비스 이용대금 웹훅 비밀 키를 등록하면 입금 알림을 받을 수 있습니다."]} />
          </div>
        </div>
      )}

      {/* 주문 처리 모달 */}
      <Modal open={!!action} onClose={() => setAction(null)} title={action ? ACTION_TITLES[action.kind] : ""}>
        {action && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-gray-100 p-3 text-gray-600">
              <div className="font-mono font-bold text-gray-900">{action.order.order_no}</div>
              <div className="mt-1">{action.order.user}</div>
              {action.order.total_amount > 0 && <div className="mt-1">결제 금액 <b className="text-gray-900">{won(action.order.total_amount)}</b></div>}
            </div>
            {(action.kind === "confirm" || action.kind === "quote") && (
              <label className="block">
                <span className="mb-1 block text-gray-600">{action.kind === "confirm" ? action.order.test_deposit ? "테스트 입금액 (원)" : "실제 입금액 (원)" : "확정 견적 금액 (원)"}</span>
                <input value={amountInput} onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={inputCls} />
              </label>
            )}
            {action.kind === "progress" && (
              <label className="block">
                <span className="mb-1 block text-gray-600">진행 단계</span>
                <select value={progressInput} onChange={(e) => setProgressInput(e.target.value)} className={inputCls}>
                  {Object.entries(SERVICE_PROGRESS_LABELS).map(([key, { label }]) => <option key={key} value={key}>{label}</option>)}
                </select>
              </label>
            )}
            {action.kind !== "confirm" && (
              <label className="block">
                <span className="mb-1 block text-gray-600">{action.kind === "quote" ? "회원 안내 메모 (견적 내용)" : action.kind === "progress" ? "회원에게 보일 안내 (결과물 주소 등)" : "사유"}</span>
                <textarea value={textInput} onChange={(e) => setTextInput(e.target.value)} rows={3} className={cn(inputCls, "h-auto py-2")} />
              </label>
            )}
            {action.kind === "confirm" && <p className="text-xs text-gray-500">입금액이 결제 금액과 다르면 결제 완료되지 않고 메모로 기록됩니다.</p>}
            {action.kind === "refund" && action.order.method === "bank_transfer" && <p className="text-xs text-accent-700">{action.order.test_deposit ? "테스트 입금 건입니다. 실제로 송금하지 마세요." : "계좌이체 결제는 상태만 환불로 변경됩니다. 실제 금액은 회원 계좌로 별도 송금해 주세요."}</p>}
            {action.kind === "quote" && <p className="text-xs text-gray-500">견적을 확정하면 입금 대기 주문이 생성됩니다.</p>}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setAction(null)} className="h-11 rounded-xl border border-gray-200 font-semibold text-gray-600 hover:bg-accent-50">닫기</button>
              <button type="button" onClick={submitAction} disabled={pending} className={cn("h-11 rounded-xl font-bold disabled:opacity-40", action.kind === "refund" || action.kind === "cancel" ? "bg-red-500 text-white hover:bg-red-600" : "bg-accent-600 text-white hover:bg-accent-700")}>
                {pending ? "처리 중..." : action.kind === "progress" ? "변경 저장" : ACTION_TITLES[action.kind]}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 발행 결과 */}
      <Modal open={!!issued} onClose={() => setIssued(null)} title="발행된 상품권 PIN">
        {issued && (
          <div className="space-y-3">
            <p className="font-bold text-gray-900">{issueBrand?.label} · {won(Number(issue.amount))} × {issued.length}장</p>
            <p className="text-[13px] text-accent-700">이 창을 닫기 전에 PIN을 복사해 두세요. 회원은 결제나 충전 화면의 상품권 사용하기에 이 번호를 입력하면 됩니다.</p>
            <ul className="max-h-72 divide-y divide-gray-200 overflow-y-auto rounded-xl bg-gray-50 px-3 text-gray-900">
              {issued.map((c) => <li key={c.pin} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="select-all font-mono text-sm">{c.pin}</span><CopyButton text={c.pin} /></li>)}
            </ul>
            <div className="flex items-center justify-between gap-3">
              {issued.length > 1 && <CopyButton text={issued.map((c) => c.pin).join("\n")} label="전체 복사" />}
              <button type="button" onClick={() => setIssued(null)} className="brand-primary ml-auto min-h-11 px-5 text-sm">확인</button>
            </div>
          </div>
        )}
      </Modal>

      {/* 구매 환불 확인 */}
      <Modal open={!!refundTarget} onClose={() => setRefundTarget(null)} title="상품권 구매 환불">
        {refundTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-gray-600">
              {refundTarget.brand_label} <span className="font-mono">{refundTarget.pin_masked}</span> {won(refundTarget.balance)} 구매를 환불합니다. 상품권은 바로 쓸 수 없게 되고 되돌릴 수 없습니다.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setRefundTarget(null)} className="h-11 rounded-xl border border-gray-200 font-semibold text-gray-600">닫기</button>
              <button type="button" onClick={() => { const id = refundTarget.id; run(() => adminRefundGiftCardAction(id), () => setRefundTarget(null)); }} disabled={pending} className="h-11 rounded-xl bg-red-500 font-bold text-white disabled:opacity-40">환불</button>
            </div>
          </div>
        )}
      </Modal>

      {/* 사용 중지 확인 */}
      <Modal open={!!voidTarget} onClose={() => setVoidTarget(null)} title="상품권 사용 중지">
        {voidTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-gray-600">
              {voidTarget.brand_label} <span className="font-mono">{voidTarget.pin_masked}</span> (잔액 {won(voidTarget.balance)})을 사용 중지합니다.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setVoidTarget(null)} className="h-11 rounded-xl border border-gray-200 font-semibold text-gray-600">닫기</button>
              <button type="button" onClick={() => { const id = voidTarget.id; run(() => adminVoidGiftCardAction(id), () => setVoidTarget(null)); }} disabled={pending} className="h-11 rounded-xl bg-red-500 font-bold text-white disabled:opacity-40">사용 중지</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
