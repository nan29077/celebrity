import type { ServiceOrderItem } from "@/lib/schema";

// 서버 → 클라이언트 직렬화용 뷰 타입 (민감정보·원본 PIN 미포함)

export interface OrderView {
  id: string;
  order_no: string;
  method: "bank_transfer" | "gift_card" | "quote";
  status: string;
  total_amount: number;
  items: ServiceOrderItem[];
  created_at: string; // "YYYY-MM-DD HH:mm" (KST)
  paid_at: string | null;
  deposit_deadline: string | null;
  test_deposit: boolean;
  virtual_account: { bank_name: string; account_no: string; account_holder: string } | null;
  depositor_name: string | null;
  cash_receipt: { type: string; identifier: string | null } | null;
  gift_card_usages: { brand_label: string; pin_masked: string; amount: number }[];
  memo: string | null;
  admin_notice: string | null;
  cancel_reason: string | null;
  progress: string | null;
  progress_note: string | null;
}

export interface OwnedGiftCardView {
  id: string;
  brand: string;
  brand_label: string;
  pin_masked: string;
  face_value: number;
  balance: number;
  status: string;
  source: string;
  registered_at: string;
  expires_at: string | null;
  usable: boolean;
}

export interface ServicePaymentPageData {
  userName: string;
  settings: {
    bank_transfer_enabled: boolean;
    test_deposit: boolean;
    confirm_deposit: boolean;
    gift_card_enabled: boolean;
    virtual_account_bank: string;
    account_holder: string;
    deposit_deadline_hours: number;
    gift_card_brands: { key: string; label: string }[];
    gift_card_purchase_enabled: boolean;
    gift_card_purchase_amounts: number[];
    notice: string | null;
  };
  virtualAccount: { bank_name: string; account_no: string; account_holder: string } | null;
  orders: OrderView[];
  giftCards: OwnedGiftCardView[];
}
