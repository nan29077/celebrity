-- ===========================================================================
-- 서비스 이용대금 결제 (계좌이체=고정식 가상계좌 / 상품권)
-- 로컬 모드의 SQLite 컬렉션(service_orders, gift_cards, gift_card_transactions,
-- user_virtual_accounts)과 동일한 구조. 금액은 정수(원, KRW).
-- ===========================================================================

alter type payment_type add value if not exists 'partner_fee';
alter type payment_type add value if not exists 'service_fee';
alter type payment_type add value if not exists 'gift_card_purchase';

create type service_payment_method as enum ('bank_transfer','gift_card','quote');
create type service_order_status as enum ('awaiting_deposit','paid','quote_requested','cancelled','expired','refunded');
create type gift_card_status as enum ('active','used','expired','void');
create type gift_card_source as enum ('purchased','registered','issued');
create type gift_card_tx_type as enum ('issue','purchase','register','use','refund','void');

-- 회원별 고정식 가상계좌 (이용약관 제9조)
create table user_virtual_accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  bank_name text not null,
  account_no text not null,
  account_holder text not null,
  provider text not null,
  provider_ref text,
  status text not null default 'active' check (status in ('active','closed')),
  created_at timestamptz not null default now()
);
create unique index user_virtual_accounts_active_uq on user_virtual_accounts(user_id) where status = 'active';
create unique index user_virtual_accounts_no_uq on user_virtual_accounts(account_no);

create table service_orders (
  id uuid primary key default gen_random_uuid(),
  order_no text not null unique,
  user_id uuid not null references profiles(id),
  method service_payment_method not null,
  items jsonb not null default '[]',           -- ServiceOrderItem[]
  total_amount integer not null check (total_amount >= 0),
  status service_order_status not null,
  payment_id uuid references payments(id),
  virtual_account jsonb,                        -- {bank_name, account_no, account_holder}
  depositor_name text,
  deposit_deadline timestamptz,
  deposited_amount integer,
  cash_receipt jsonb,                           -- {type, identifier}
  gift_card_usages jsonb not null default '[]', -- ServiceOrderGiftCardUsage[]
  provider text not null,
  provider_tx_id text,
  memo text,
  admin_memo text,
  cancel_reason text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  paid_at timestamptz,
  cancelled_at timestamptz
);
create index service_orders_user_idx on service_orders(user_id, created_at desc);
create index service_orders_status_idx on service_orders(status);

create table gift_cards (
  id uuid primary key default gen_random_uuid(),
  brand text not null,
  face_value integer not null check (face_value > 0),
  balance integer not null check (balance >= 0),
  pin_hash text not null unique,   -- sha256(pepper:정규화PIN). 원본 PIN 미저장
  pin_masked text not null,
  owner_id uuid references profiles(id),
  status gift_card_status not null default 'active',
  source gift_card_source not null,
  purchase_payment_id uuid references payments(id),
  provider text not null,
  provider_ref text,
  issued_by uuid references profiles(id),
  registered_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index gift_cards_owner_idx on gift_cards(owner_id);

create table gift_card_transactions (
  id uuid primary key default gen_random_uuid(),
  gift_card_id uuid not null references gift_cards(id),
  user_id uuid references profiles(id),
  type gift_card_tx_type not null,
  amount integer not null,
  balance_after integer not null,
  order_id uuid references service_orders(id),
  provider_tx_id text,
  created_at timestamptz not null default now()
);

-- RLS: 본인 데이터 조회만 허용, 쓰기는 서버(service role)에서만 ----------------
alter table user_virtual_accounts enable row level security;
alter table service_orders enable row level security;
alter table gift_cards enable row level security;
alter table gift_card_transactions enable row level security;

create policy user_virtual_accounts_self on user_virtual_accounts for select using (user_id = current_profile_id() or is_admin());
create policy service_orders_self on service_orders for select using (user_id = current_profile_id() or is_admin());
create policy gift_cards_self on gift_cards for select using (owner_id = current_profile_id() or is_admin());
create policy gift_card_tx_self on gift_card_transactions for select using (user_id = current_profile_id() or is_admin());
