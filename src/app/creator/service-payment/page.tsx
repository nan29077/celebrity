import { mockAllowed } from "@/lib/payment/provider";
import { getVirtualAccountProvider } from "@/lib/payment/virtual-account-provider";
import type { Metadata } from "next";
import { requirePartner } from "@/lib/auth";
import { getDb, tx } from "@/lib/db";
import { displayName } from "@/lib/schema";
import { giftCardBrandLabel, GIFT_CARD_BRANDS } from "@/lib/service-payment/catalog";
import {
  activeVirtualAccount,
  ensureServicePaymentCollections,
  expireOverdueOrders,
  getServicePaymentSettings,
  isGiftCardUsable,
  isTestDeposit,
} from "@/lib/service-payment/core";
import { ServicePaymentClient } from "./_client";
import type { ServicePaymentPageData } from "./_types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "서비스 이용대금 결제" };

/** ISO → "YYYY-MM-DD HH:mm" (KST, 서버/클라이언트 동일 결과) */
function kst(iso: string | null | undefined): string | null {
  if (!iso) return null;
  return new Date(new Date(iso).getTime() + 9 * 3600 * 1000).toISOString().slice(0, 16).replace("T", " ");
}

export default async function CreatorServicePaymentPage() {
  const user = await requirePartner();

  // 입금 기한이 지난 본인 주문은 조회 시점에 만료 처리
  let db = getDb();
  ensureServicePaymentCollections(db);
  const t = Date.now();
  const hasOverdue = db.service_orders.some(
    (o) => o.user_id === user.id && o.status === "awaiting_deposit" && o.deposit_deadline && new Date(o.deposit_deadline).getTime() < t
  );
  if (hasOverdue) {
    tx((d) => {
      ensureServicePaymentCollections(d);
      expireOverdueOrders(d);
    });
    db = getDb();
    ensureServicePaymentCollections(db);
  }

  const settings = getServicePaymentSettings(db);
  const provider = getVirtualAccountProvider().name;
  const testDeposit = provider === "mock" && mockAllowed();
  // 회사 계좌는 신청 시점의 최신 설정을 사용하므로 이전 주문 계좌를 미리 보여주지 않는다.
  const va = provider === "mock" && !testDeposit ? null : activeVirtualAccount(db, user.id, provider);

  const orders = db.service_orders
    .filter((o) => o.user_id === user.id)
    .sort((a, b) => (a.created_at < b.created_at ? 1 : -1))
    .map((o) => ({
      id: o.id,
      order_no: o.order_no,
      method: o.method,
      status: o.status,
      total_amount: o.total_amount,
      items: o.items,
      created_at: kst(o.created_at)!,
      paid_at: kst(o.paid_at),
      deposit_deadline: kst(o.deposit_deadline),
      test_deposit: isTestDeposit(db, o),
      virtual_account: o.virtual_account,
      depositor_name: o.depositor_name,
      cash_receipt: o.cash_receipt,
      gift_card_usages: o.gift_card_usages.map((u) => ({ brand_label: giftCardBrandLabel(u.brand), pin_masked: u.pin_masked, amount: u.amount })),
      memo: o.memo,
      // 관리자 메모는 견적 안내 용도로만 노출
      admin_notice: o.status === "quote_requested" || o.items.some((i) => i.is_quote) ? o.admin_memo : null,
      cancel_reason: o.cancel_reason,
      progress: o.status === "paid" ? o.progress ?? "received" : null,
      progress_note: o.status === "paid" ? o.progress_note ?? null : null,
    }));

  const giftCards = db.gift_cards
    .filter((g) => g.owner_id === user.id)
    .sort((a, b) => ((a.registered_at ?? a.created_at) < (b.registered_at ?? b.created_at) ? 1 : -1))
    .map((g) => ({
      id: g.id,
      brand: g.brand,
      brand_label: giftCardBrandLabel(g.brand),
      pin_masked: g.pin_masked,
      face_value: g.face_value,
      balance: g.balance,
      status: g.status,
      source: g.source,
      registered_at: kst(g.registered_at ?? g.created_at)!,
      expires_at: kst(g.expires_at),
      usable: isGiftCardUsable(g) && settings.gift_card_brands.includes(g.brand),
    }));

  const data: ServicePaymentPageData = {
    userName: user.name || displayName(user),
    settings: {
      bank_transfer_enabled: settings.bank_transfer_enabled,
      test_deposit: testDeposit,
      gift_card_enabled: settings.gift_card_enabled,
      virtual_account_bank: settings.virtual_account_bank,
      account_holder: settings.account_holder,
      deposit_deadline_hours: settings.deposit_deadline_hours,
      gift_card_brands: GIFT_CARD_BRANDS.filter((b) => settings.gift_card_brands.includes(b.key)),
      gift_card_purchase_enabled: mockAllowed(),
      gift_card_purchase_amounts: settings.gift_card_purchase_amounts,
      notice: settings.notice,
    },
    virtualAccount: va ? { bank_name: va.bank_name, account_no: va.account_no, account_holder: va.account_holder } : null,
    orders,
    giftCards,
  };

  return <ServicePaymentClient data={data} />;
}
