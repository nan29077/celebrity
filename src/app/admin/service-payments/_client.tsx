"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/cn";
import type { ServicePaymentSettings } from "@/lib/schema";
import {
  GIFT_CARD_BRANDS,
  GIFT_CARD_SOURCE_LABELS,
  GIFT_CARD_STATUS_LABELS,
  SERVICE_ORDER_STATUS_LABELS,
  SERVICE_PAYMENT_METHOD_LABELS,
} from "@/lib/service-payment/catalog";
import {
  adminCancelServiceOrderAction,
  adminConfirmDepositAction,
  adminIssueGiftCardsAction,
  adminQuoteServiceOrderAction,
  adminRefundServiceOrderAction,
  adminSaveServicePaymentSettingsAction,
  adminVoidGiftCardAction,
} from "@/lib/actions/service-payment-actions";
import { CopyButton, Ico, InfoList, Modal, won } from "@/components/service-payment/ui";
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
  account: string | null;
  depositor_name: string | null;
  deposited_amount: number | null;
  cash_receipt: string | null;
  gift_cards: string[];
  memo: string | null;
  admin_memo: string | null;
  cancel_reason: string | null;
}

export interface AdminCardRow {
  id: string;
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
  gray: "bg-white/10 text-white/60",
  green: "bg-green-500/15 text-green-400",
  yellow: "bg-accent-500/15 text-accent-400",
  red: "bg-red-500/15 text-red-400",
  blue: "bg-blue-500/15 text-blue-400",
  purple: "bg-purple-500/15 text-purple-300",
};
const Pill = ({ tone, children }: { tone: Tone; children: React.ReactNode }) => (
  <span className={cn("inline-flex whitespace-nowrap rounded-md px-2 py-0.5 text-xs font-semibold", toneCls[tone])}>{children}</span>
);
const inputCls = "h-10 w-full rounded-xl border border-white/15 bg-black/30 px-3 text-sm text-white placeholder:text-white/30 focus:border-accent-400/60 focus:outline-none";

type ActionKind = "confirm" | "cancel" | "refund" | "quote";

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
  providers: { va: string; gift: string; pay: string };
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

  const [issue, setIssue] = useState({ brand: GIFT_CARD_BRANDS[0].key, amount: "10000", count: "1" });
  const [issued, setIssued] = useState<{ pin: string; pin_masked: string }[] | null>(null);
  const [voidTarget, setVoidTarget] = useState<AdminCardRow | null>(null);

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
    setTextInput("");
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
  };

  const submitIssue = () =>
    start(async () => {
      const r = await adminIssueGiftCardsAction({ brand: issue.brand, amount: Number(issue.amount), count: Number(issue.count) });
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

  const ACTION_TITLES: Record<ActionKind, string> = { confirm: "입금 확인", cancel: "주문 취소", refund: "환불 처리", quote: "견적 확정" };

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
        <div className={cn("flex items-start gap-2 rounded-xl border px-4 py-3 text-sm", flash.ok ? "border-green-500/30 bg-green-500/10 text-green-300" : "border-red-500/30 bg-red-500/10 text-red-300")}>
          <span className="flex-1">{flash.text}</span>
          <button type="button" onClick={() => setFlash(null)} aria-label="닫기">
            <Ico.X size={16} />
          </button>
        </div>
      )}

      <div className="flex gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1">
        {(
          [
            ["orders", `주문 관리 (${orders.length})`],
            ["cards", `상품권 관리 (${cards.length})`],
            ["settings", "결제 설정"],
          ] as const
        ).map(([k, l]) => (
          <button key={k} type="button" onClick={() => setTab(k)} className={cn("h-9 flex-1 rounded-lg text-sm font-bold transition", tab === k ? "bg-white text-black" : "text-white/55 hover:text-white")}>
            {l}
          </button>
        ))}
      </div>

      {tab === "orders" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {["all", "awaiting_deposit", "quote_requested", "paid", "expired", "cancelled", "refunded"].map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => setStatusFilter(s)}
                className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", statusFilter === s ? "border-accent-400 bg-accent-400/15 text-accent-300" : "border-white/15 text-white/55")}
              >
                {s === "all" ? "전체" : SERVICE_ORDER_STATUS_LABELS[s]?.label}
                <span className="ml-1 opacity-60">{s === "all" ? orders.length : orders.filter((o) => o.status === s).length}</span>
              </button>
            ))}
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="주문번호 · 회원 · 입금자명 검색" className={cn(inputCls, "ml-auto h-9 w-full sm:w-64")} />
          </div>

          {filtered.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-white/10 py-14 text-center text-sm text-white/40">해당하는 주문이 없습니다.</p>
          ) : (
            <div className="space-y-2">
              {filtered.map((o) => {
                const st = SERVICE_ORDER_STATUS_LABELS[o.status] ?? { label: o.status, tone: "gray" as Tone };
                return (
                  <div key={o.id} className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">{o.order_no}</span>
                      <Pill tone={o.method === "gift_card" ? "green" : o.method === "quote" ? "purple" : "blue"}>{SERVICE_PAYMENT_METHOD_LABELS[o.method] ?? o.method}</Pill>
                      <Pill tone={st.tone}>{st.label}</Pill>
                      <span className="text-xs text-white/40">{o.created_at}</span>
                      <span className="ml-auto text-lg font-black text-white">{o.total_amount ? won(o.total_amount) : "-"}</span>
                    </div>
                    <div className="mt-2 grid gap-x-6 gap-y-1 text-[13px] text-white/60 md:grid-cols-2">
                      <div>회원: <span className="text-white/80">{o.user}</span></div>
                      {o.account && <div>입금계좌: <span className="font-mono text-white/80">{o.account}</span> · 입금자 <span className="text-white/80">{o.depositor_name ?? "-"}</span></div>}
                      {o.deposit_deadline && o.status === "awaiting_deposit" && <div>입금기한: <span className="text-accent-300">{o.deposit_deadline}</span></div>}
                      {o.paid_at && <div>결제일시: {o.paid_at}</div>}
                      {o.deposited_amount != null && o.deposited_amount !== o.total_amount && <div className="text-red-300">실입금액: {won(o.deposited_amount)}</div>}
                      {o.cash_receipt && <div>현금영수증: {o.cash_receipt}</div>}
                      {o.gift_cards.length > 0 && <div>상품권: {o.gift_cards.join(" / ")}</div>}
                      {o.cancel_reason && <div>사유: {o.cancel_reason}</div>}
                    </div>
                    <ul className="mt-2 space-y-0.5 text-[13px] text-white/75">
                      {o.items.map((it, i) => (
                        <li key={i}>· {it}</li>
                      ))}
                    </ul>
                    {(o.notes.length > 0 || o.memo || o.admin_memo) && (
                      <div className="mt-2 space-y-1 rounded-lg bg-black/30 px-3 py-2 text-xs text-white/55">
                        {o.notes.map((n, i) => <div key={i}>요청: {n}</div>)}
                        {o.memo && <div>요청사항: {o.memo}</div>}
                        {o.admin_memo && <div className="whitespace-pre-line text-blue-300/80">관리자 메모: {o.admin_memo}</div>}
                      </div>
                    )}
                    <div className="mt-3 flex flex-wrap gap-2">
                      {(o.status === "awaiting_deposit" || o.status === "expired") && (
                        <button type="button" onClick={() => openAction("confirm", o)} className="h-8 rounded-lg bg-accent-400 px-3 text-xs font-bold text-black hover:bg-accent-300">입금 확인</button>
                      )}
                      {o.status === "quote_requested" && (
                        <button type="button" onClick={() => openAction("quote", o)} className="h-8 rounded-lg bg-accent-400 px-3 text-xs font-bold text-black hover:bg-accent-300">견적 확정</button>
                      )}
                      {["awaiting_deposit", "quote_requested", "expired"].includes(o.status) && (
                        <button type="button" onClick={() => openAction("cancel", o)} className="h-8 rounded-lg border border-white/15 px-3 text-xs font-semibold text-white/70 hover:bg-white/10">취소</button>
                      )}
                      {o.status === "paid" && (
                        <button type="button" onClick={() => openAction("refund", o)} className="h-8 rounded-lg border border-red-500/40 px-3 text-xs font-semibold text-red-300 hover:bg-red-500/10">환불</button>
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
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <h3 className="font-bold text-white">상품권 발행</h3>
            <p className="mt-1 text-xs text-white/45">이벤트 지급·테스트용 상품권을 발행합니다. 발행된 PIN은 발행 직후에만 확인할 수 있습니다.</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_160px_100px_auto]">
              <select value={issue.brand} onChange={(e) => setIssue({ ...issue, brand: e.target.value })} className={cn(inputCls, "[&>option]:bg-[#141414]")}>
                {GIFT_CARD_BRANDS.map((b) => <option key={b.key} value={b.key}>{b.label}</option>)}
              </select>
              <input value={issue.amount} onChange={(e) => setIssue({ ...issue, amount: e.target.value.replace(/\D/g, "") })} placeholder="금액(원)" inputMode="numeric" className={inputCls} />
              <input value={issue.count} onChange={(e) => setIssue({ ...issue, count: e.target.value.replace(/\D/g, "") })} placeholder="수량" inputMode="numeric" className={inputCls} />
              <button type="button" onClick={submitIssue} disabled={pending} className="h-10 rounded-xl bg-accent-400 px-4 text-sm font-bold text-black hover:bg-accent-300 disabled:opacity-40">발행</button>
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-white/10 bg-white/[0.03]">
            {cards.length === 0 ? (
              <p className="py-14 text-center text-sm text-white/40">발행된 상품권이 없습니다.</p>
            ) : (
              <table className="w-full min-w-[900px] text-left text-sm">
                <thead className="text-xs text-white/45">
                  <tr>
                    {["발행일시", "종류", "PIN", "액면가", "잔액", "경로", "소유 회원", "상태", "유효기간", ""].map((h) => <th key={h} className="px-4 py-3 font-semibold">{h}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {cards.map((c) => {
                    const st = GIFT_CARD_STATUS_LABELS[c.status] ?? { label: c.status, tone: "gray" as Tone };
                    return (
                      <tr key={c.id} className="border-t border-white/[0.06] text-white/70">
                        <td className="whitespace-nowrap px-4 py-2.5 text-white/50">{c.created_at}</td>
                        <td className="px-4 py-2.5">{c.brand_label}</td>
                        <td className="px-4 py-2.5 font-mono text-xs">{c.pin_masked}</td>
                        <td className="px-4 py-2.5">{won(c.face_value)}</td>
                        <td className="px-4 py-2.5 font-semibold text-white">{won(c.balance)}</td>
                        <td className="px-4 py-2.5 text-white/55">{GIFT_CARD_SOURCE_LABELS[c.source] ?? c.source}</td>
                        <td className="max-w-[200px] truncate px-4 py-2.5 text-white/55">{c.owner}</td>
                        <td className="px-4 py-2.5"><Pill tone={st.tone}>{st.label}</Pill></td>
                        <td className="whitespace-nowrap px-4 py-2.5 text-xs text-white/45">{c.expires_at?.slice(0, 10) ?? "-"}</td>
                        <td className="px-4 py-2.5 text-right">
                          {c.status !== "void" && (
                            <button type="button" onClick={() => setVoidTarget(c)} className="rounded-lg border border-red-500/40 px-2.5 py-1 text-xs text-red-300 hover:bg-red-500/10">사용 중지</button>
                          )}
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
        <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
          <div className="space-y-5 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              {(
                [
                  ["bank_transfer_enabled", "계좌이체 결제 사용"],
                  ["gift_card_enabled", "상품권 결제 사용"],
                ] as const
              ).map(([k, l]) => (
                <label key={k} className="flex cursor-pointer items-center justify-between rounded-xl border border-white/10 px-4 py-3 text-sm text-white/80">
                  {l}
                  <input type="checkbox" checked={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.checked })} className="h-4 w-4 accent-accent-400" />
                </label>
              ))}
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="block text-sm">
                <span className="mb-1 block text-white/60">가상계좌 발급 은행</span>
                <input value={form.virtual_account_bank} onChange={(e) => setForm({ ...form, virtual_account_bank: e.target.value })} className={inputCls} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-white/60">예금주 표기</span>
                <input value={form.account_holder} onChange={(e) => setForm({ ...form, account_holder: e.target.value })} className={inputCls} />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-white/60">입금 기한 (시간)</span>
                <input value={String(form.deposit_deadline_hours)} onChange={(e) => setForm({ ...form, deposit_deadline_hours: Number(e.target.value.replace(/\D/g, "")) || 0 })} inputMode="numeric" className={inputCls} />
              </label>
            </div>
            <div>
              <span className="mb-1.5 block text-sm text-white/60">사용 가능 상품권</span>
              <div className="flex flex-wrap gap-2">
                {GIFT_CARD_BRANDS.map((b) => {
                  const on = form.gift_card_brands.includes(b.key);
                  return (
                    <button
                      key={b.key}
                      type="button"
                      onClick={() => setForm({ ...form, gift_card_brands: on ? form.gift_card_brands.filter((x) => x !== b.key) : [...form.gift_card_brands, b.key] })}
                      className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold", on ? "border-accent-400 bg-accent-400/15 text-accent-300" : "border-white/15 text-white/50")}
                    >
                      {b.label}
                    </button>
                  );
                })}
              </div>
            </div>
            <label className="block text-sm">
              <span className="mb-1 block text-white/60">상품권 구매 금액 (쉼표로 구분)</span>
              <input value={form.amountsText} onChange={(e) => setForm({ ...form, amountsText: e.target.value })} className={inputCls} placeholder="10000, 50000, 100000, 500000" />
            </label>
            <label className="block text-sm">
              <span className="mb-1 block text-white/60">결제 이용 안내 추가 문구</span>
              <textarea value={form.notice ?? ""} onChange={(e) => setForm({ ...form, notice: e.target.value })} rows={3} className={cn(inputCls, "h-auto py-2")} />
            </label>
            <button type="button" onClick={saveSettings} disabled={pending} className="h-11 rounded-xl bg-accent-400 px-6 text-sm font-bold text-black hover:bg-accent-300 disabled:opacity-40">설정 저장</button>
          </div>

          <div className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm">
            <h3 className="font-bold text-white">결제 연동 상태</h3>
            {(
              [
                ["가상계좌", providers.va, "CELEBRITY_VIRTUAL_ACCOUNT_PROVIDER"],
                ["상품권", providers.gift, "CELEBRITY_GIFT_CARD_PROVIDER"],
                ["상품권 구매 결제", providers.pay, "CELEBRITY_PAYMENT_PROVIDER"],
              ] as const
            ).map(([l, v, env]) => (
              <div key={env} className="flex items-center justify-between gap-2">
                <span className="text-white/60">{l}</span>
                <span className="flex items-center gap-2">
                  <Pill tone={v === "mock" ? "yellow" : "green"}>{v === "mock" ? "테스트(mock)" : v}</Pill>
                </span>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2">
              <span className="text-white/60">입금 통보 웹훅</span>
              <Pill tone={webhookConfigured ? "green" : "gray"}>{webhookConfigured ? "설정됨" : "미설정"}</Pill>
            </div>
            <div className="rounded-lg bg-black/30 p-3 font-mono text-[11px] text-white/55">
              POST /api/webhooks/service-payment/deposit
              <div className="mt-2"><CopyButton text="/api/webhooks/service-payment/deposit" label="경로 복사" /></div>
            </div>
            <InfoList items={["PG 계약 후 환경변수로 프로바이더를 교체하면 화면·로직 수정 없이 실결제로 전환됩니다.", "웹훅은 CELEBRITY_SERVICE_PAYMENT_WEBHOOK_SECRET 설정 시 활성화됩니다."]} />
          </div>
        </div>
      )}

      {/* 주문 처리 모달 */}
      <Modal open={!!action} onClose={() => setAction(null)} title={action ? ACTION_TITLES[action.kind] : ""}>
        {action && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl bg-white/[0.04] p-3 text-white/65">
              <div className="font-mono font-bold text-white">{action.order.order_no}</div>
              <div className="mt-1">{action.order.user}</div>
              {action.order.total_amount > 0 && <div className="mt-1">결제 금액 <b className="text-white">{won(action.order.total_amount)}</b></div>}
            </div>
            {(action.kind === "confirm" || action.kind === "quote") && (
              <label className="block">
                <span className="mb-1 block text-white/60">{action.kind === "confirm" ? "실제 입금액 (원)" : "확정 견적 금액 (원)"}</span>
                <input value={amountInput} onChange={(e) => setAmountInput(e.target.value.replace(/\D/g, ""))} inputMode="numeric" className={inputCls} />
              </label>
            )}
            {action.kind !== "confirm" && (
              <label className="block">
                <span className="mb-1 block text-white/60">{action.kind === "quote" ? "회원 안내 메모 (견적 내용)" : "사유"}</span>
                <textarea value={textInput} onChange={(e) => setTextInput(e.target.value)} rows={3} className={cn(inputCls, "h-auto py-2")} />
              </label>
            )}
            {action.kind === "confirm" && <p className="text-xs text-white/45">입금액이 결제 금액과 다르면 결제 완료되지 않고 메모로 기록됩니다.</p>}
            {action.kind === "refund" && action.order.method === "bank_transfer" && <p className="text-xs text-accent-300/80">계좌이체 결제는 상태만 환불로 변경됩니다. 실제 금액은 회원 계좌로 별도 송금해주세요.</p>}
            {action.kind === "quote" && <p className="text-xs text-white/45">확정 시 회원 전용 가상계좌로 입금 대기 주문이 생성됩니다.</p>}
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setAction(null)} className="h-11 rounded-xl border border-white/15 font-semibold text-white/70 hover:bg-white/10">닫기</button>
              <button type="button" onClick={submitAction} disabled={pending} className={cn("h-11 rounded-xl font-bold disabled:opacity-40", action.kind === "refund" || action.kind === "cancel" ? "bg-red-500 text-white hover:bg-red-600" : "bg-accent-400 text-black hover:bg-accent-300")}>
                {pending ? "처리 중..." : ACTION_TITLES[action.kind]}
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* 발행 결과 */}
      <Modal open={!!issued} onClose={() => setIssued(null)} title="발행된 상품권 PIN">
        {issued && (
          <div className="space-y-3">
            <p className="text-xs text-accent-300/80">이 창을 닫으면 PIN을 다시 확인할 수 없습니다.</p>
            <ul className="max-h-72 space-y-1 overflow-y-auto rounded-xl bg-black/30 p-3 font-mono text-sm text-white">
              {issued.map((c) => <li key={c.pin}>{c.pin}</li>)}
            </ul>
            <CopyButton text={issued.map((c) => c.pin).join("\n")} label="전체 복사" />
          </div>
        )}
      </Modal>

      {/* 사용 중지 확인 */}
      <Modal open={!!voidTarget} onClose={() => setVoidTarget(null)} title="상품권 사용 중지">
        {voidTarget && (
          <div className="space-y-4 text-sm">
            <p className="text-white/65">
              {voidTarget.brand_label} <span className="font-mono">{voidTarget.pin_masked}</span> (잔액 {won(voidTarget.balance)})을 사용 중지합니다.
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setVoidTarget(null)} className="h-11 rounded-xl border border-white/15 font-semibold text-white/70">닫기</button>
              <button type="button" onClick={() => { const id = voidTarget.id; run(() => adminVoidGiftCardAction(id), () => setVoidTarget(null)); }} disabled={pending} className="h-11 rounded-xl bg-red-500 font-bold text-white disabled:opacity-40">사용 중지</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
