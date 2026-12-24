import { mailReady } from "@/lib/mail";
import { mockAllowed, paymentMode } from "@/lib/payment/provider";
import { requireAdmin } from "@/lib/auth";
import { getDb, tx } from "@/lib/db";
import { displayName } from "@/lib/schema";
import { giftCardBrandLabel } from "@/lib/service-payment/catalog";
import { canRefundGiftCard, ensureServicePaymentCollections, expireOverdueOrders, getServicePaymentSettings, isTestDeposit, isOverdue } from "@/lib/service-payment/core";
import { AdminServicePaymentsClient, type AdminCardRow, type AdminOrderRow } from "./_client";

export const dynamic = "force-dynamic";

function kst(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
}

export default async function AdminServicePaymentsPage(props: { searchParams?: Promise<{ q?: string }> }) {
  const searchParams = await props.searchParams;
  await requireAdmin();
  let db = getDb();
  ensureServicePaymentCollections(db);
  // 입금 기한이 지난 주문은 화면을 열 때 만료 처리한다.
  if (db.service_orders.some(isOverdue)) {
    tx((d) => void expireOverdueOrders(d));
    db = getDb();
    ensureServicePaymentCollections(db);
  }
  const settings = getServicePaymentSettings(db);
  const nameOf = (id: string | null) => {
    if (!id) return "-";
    const p = db.profiles.find((x) => x.id === id);
    return p ? `${displayName(p)} (${p.email})` : "알 수 없음";
  };

  const orders: AdminOrderRow[] = [...db.service_orders]
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .map((o) => ({
      id: o.id,
      order_no: o.order_no,
      user: nameOf(o.user_id),
      method: o.method,
      status: o.status,
      total_amount: o.total_amount,
      items: o.items.map((i) => `${i.service_name}${i.option_label ? ` · ${i.option_label}` : ""}${i.is_quote ? "" : ` × ${i.quantity}${i.unit_label}`}`),
      notes: o.items.filter((i) => i.note).map((i) => `${i.service_name}: ${i.note}`),
      created_at: kst(o.created_at)!,
      paid_at: kst(o.paid_at),
      deposit_deadline: kst(o.deposit_deadline),
      test_deposit: isTestDeposit(db, o),
      account: o.virtual_account ? `${o.virtual_account.bank_name} ${o.virtual_account.account_no}` : null,
      depositor_name: o.depositor_name,
      deposited_amount: o.deposited_amount,
      cash_receipt: o.cash_receipt && o.cash_receipt.type !== "none" ? `${o.cash_receipt.type === "income" ? "소득공제" : "지출증빙"} ${o.cash_receipt.identifier ?? ""}` : null,
      gift_cards: o.gift_card_usages.map((u) => `${giftCardBrandLabel(u.brand)} ${u.pin_masked} · ${u.amount.toLocaleString()}원`),
      memo: o.memo,
      admin_memo: o.admin_memo,
      progress: o.status === "paid" ? o.progress ?? "received" : null,
      progress_note: o.progress_note ?? null,
      cancel_reason: o.cancel_reason,
    }));

  const cards: AdminCardRow[] = [...db.gift_cards]
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .map((g) => ({
      id: g.id,
      refundable: canRefundGiftCard(db, g),
      brand_label: giftCardBrandLabel(g.brand),
      pin_masked: g.pin_masked,
      face_value: g.face_value,
      balance: g.balance,
      status: g.status,
      source: g.source,
      owner: g.owner_id ? nameOf(g.owner_id) : "미등록",
      created_at: kst(g.created_at)!,
      expires_at: kst(g.expires_at),
    }));

  const monthPrefix = new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 7);
  const stats = {
    awaitingCount: db.service_orders.filter((o) => o.status === "awaiting_deposit").length,
    awaitingAmount: db.service_orders.filter((o) => o.status === "awaiting_deposit").reduce((s, o) => s + o.total_amount, 0),
    monthPaid: db.service_orders.filter((o) => o.status === "paid" && (kst(o.paid_at) ?? "").startsWith(monthPrefix)).reduce((s, o) => s + o.total_amount, 0),
    quoteCount: db.service_orders.filter((o) => o.status === "quote_requested").length,
    giftBalance: db.gift_cards.filter((g) => g.status === "active").reduce((s, g) => s + g.balance, 0),
  };

  return (
    <AdminServicePaymentsClient
      initialQuery={searchParams?.q ?? ""}
      orders={orders}
      cards={cards}
      settings={settings}
      stats={stats}
      webhookConfigured={!!process.env.CELEBRITY_SERVICE_PAYMENT_WEBHOOK_SECRET}
      providers={{
        // 가상계좌와 상품권은 모의 기능뿐이라 운영에서는 쓰지 않는다.
        va: mockAllowed() ? "테스트" : "회사 계좌로 대신함",
        gift: mockAllowed() ? "테스트" : "구매 준비 중",
        pay: { mock: "테스트", manual: "입금 확인 방식", toss: "토스페이먼츠" }[paymentMode()],
        mail: mailReady() ? "설정됨" : "미설정",
      }}
    />
  );
}
