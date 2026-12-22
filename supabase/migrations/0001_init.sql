-- ===========================================================================
-- 셀러브리티 - Supabase/PostgreSQL 스키마 (요구사항 6)
-- 모든 금액은 정수(원, KRW). [TODO] 운영 전환 시 DATA_DRIVER=supabase 와 함께 사용.
-- ===========================================================================

create extension if not exists "pgcrypto";

-- ENUM 타입 ----------------------------------------------------------------
create type role as enum ('admin','creator','buyer','advertiser');
create type advertiser_type as enum ('execution_company','agency');
create type user_status as enum ('pending','active','suspended','withdrawn');
create type platform as enum ('youtube','instagram','tiktok');
create type commission_basis as enum ('agency_charge','agency_spend','campaign_completed');
create type payment_type as enum ('signup_fee','subscription','video_purchase','custom_video_order','point_charge');
create type payment_status as enum ('pending','paid','failed','cancelled','refunded');
create type wallet_tx_type as enum ('video_sale','custom_video','campaign_reward','signup_referral','advertiser_commission','payout','adjustment');
create type wallet_tx_status as enum ('pending','available','requested','paid','cancelled');
create type point_tx_type as enum ('charge','spend','refund','adjustment');
create type video_status as enum ('draft','pending_review','available','sold','rejected','hidden');
create type video_purchase_status as enum ('pending','paid','completed','refunded');
create type request_status as enum ('draft','payment_pending','paid','open','assigned','in_progress','submitted','revision_requested','approved','completed','cancelled','refunded');
create type application_status as enum ('applied','accepted','rejected','cancelled');
create type delivery_status as enum ('submitted','revision_requested','approved','rejected');
create type campaign_type as enum ('create_and_distribute','distribute_own_video','distribute_existing_video','create_only');
create type campaign_status as enum ('draft','point_pending','paid','admin_review','published','recruiting','in_progress','submitted','completed','rejected','cancelled','refunded');
create type campaign_app_status as enum ('applied','approved','rejected','cancelled');
create type campaign_delivery_status as enum ('submitted','approved','rejected','revision_requested');
create type verified_status as enum ('unverified','pending','verified');
create type payout_status as enum ('requested','approved','rejected','paid');

create type referral_reward_status as enum ('PENDING','PAID','CANCELLED');
create type campaign_participation_status as enum ('applied','accepted','video_submitted','video_approved','video_rejected','deploy_submitted','deploy_approved','deploy_rejected','completed');
create type campaign_video_source as enum ('advertiser_uploaded','produced');
create type campaign_video_status as enum ('unassigned','assigned','downloaded','distributed');
create type campaign_author_role as enum ('admin','creator','advertiser');
create type studio_request_status as enum ('open','in_progress','completed','cancelled');
create type product_display_status as enum ('displayed','hidden');
create type product_sell_status as enum ('selling','stopped','soldout');
create type cafe24_sync_status as enum ('not_synced','pending','synced','failed');
create type cafe24_mode as enum ('real','mock');
create type shipping_fee_type as enum ('free','fixed','conditional');
create type shorts_commerce_status as enum ('draft','linked','active');
create type shorts_video_source as enum ('self','studio');
create type order_status as enum ('paid','preparing','shipped','delivered','cancelled');
create type shorts_market_category as enum ('스포츠','오락','유머','음악','게임','뷰티/패션','푸드','여행','교육','테크/IT','반려동물','자연/아웃도어');
create type shorts_market_status as enum ('pending','approved','rejected');
create type shorts_market_purchase_status as enum ('completed','refunded');
create type shorts_market_payment_source as enum ('buyer_point','advertiser_point','creator_wallet');
create type live_broadcast_status as enum ('scheduled','live','ended');
create type custom_request_status as enum ('pending','approved','rejected','in_progress','completed','cancelled');
create type buyer_point_tx_type as enum ('earn','spend','refund','adjustment');

-- 6.1 profiles -------------------------------------------------------------
create table profiles (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete cascade,
  email text unique not null,
  name text not null,
  phone text,
  role role not null,
  advertiser_type advertiser_type,
  parent_advertiser_id uuid references profiles(id),
  referral_code text unique not null,
  referred_by_user_id uuid references profiles(id),
  status user_status not null default 'pending',
  avatar_url text,
  subscription_active_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.2 app_settings (key-value) --------------------------------------------
create table app_settings (
  id uuid primary key default gen_random_uuid(),
  key text unique not null,
  value_json jsonb not null,
  description text,
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

-- 6.3 fee_settings ---------------------------------------------------------
create table fee_settings (
  id uuid primary key default gen_random_uuid(),
  target_role role not null unique,
  signup_fee_enabled boolean not null default false,
  signup_fee_amount integer not null default 0,
  referral_commission_rate integer not null default 0,
  subscription_enabled boolean not null default false,
  subscription_amount integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.4 referral_relations ---------------------------------------------------
create table referral_relations (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references profiles(id),
  referee_id uuid not null references profiles(id),
  referral_type text not null check (referral_type in ('signup','advertiser_hierarchy')),
  created_at timestamptz not null default now()
);

-- 6.5 wallets --------------------------------------------------------------
create table wallets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references profiles(id) on delete cascade,
  pending_balance integer not null default 0,
  available_balance integer not null default 0,
  paid_balance integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.6 wallet_transactions --------------------------------------------------
create table wallet_transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  type wallet_tx_type not null,
  amount integer not null,
  status wallet_tx_status not null,
  related_table text,
  related_id uuid,
  memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.7 advertiser_point_wallets ---------------------------------------------
create table advertiser_point_wallets (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null unique references profiles(id) on delete cascade,
  point_balance integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.8 point_transactions ---------------------------------------------------
create table point_transactions (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references profiles(id) on delete cascade,
  type point_tx_type not null,
  amount integer not null,
  balance_after integer not null,
  payment_id uuid,
  campaign_id uuid,
  memo text,
  created_at timestamptz not null default now()
);

-- 6.9 payments -------------------------------------------------------------
create table payments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  payment_type payment_type not null,
  amount integer not null,
  status payment_status not null default 'pending',
  provider text not null default 'mock',
  provider_payment_id text,
  metadata_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- 6.10 categories ----------------------------------------------------------
create table categories (
  id uuid primary key default gen_random_uuid(),
  platform platform not null,
  name text not null,
  slug text not null,
  parent_id uuid references categories(id),
  sort_order integer not null default 0,
  is_active boolean not null default true
);

-- 6.11 videos --------------------------------------------------------------
create table videos (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text default '',
  platform platform not null,
  category_id uuid references categories(id),
  tags text[] not null default '{}',
  duration_seconds integer not null,
  price integer not null,
  original_video_url text not null,
  preview_video_url text,
  thumbnail_url text,
  status video_status not null default 'pending_review',
  copyright_confirmed boolean not null default false,
  sold_to_user_id uuid references profiles(id),
  sold_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.12 video_purchases -----------------------------------------------------
create table video_purchases (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references profiles(id) on delete cascade,
  video_id uuid not null references videos(id),
  payment_id uuid references payments(id),
  amount integer not null,
  status video_purchase_status not null default 'pending',
  download_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.13 custom_video_requests -----------------------------------------------
create table custom_video_requests (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references profiles(id) on delete cascade,
  assigned_creator_id uuid references profiles(id),
  title text not null,
  requirements text not null,
  reference_links text,
  platform platform not null,
  category_id uuid references categories(id),
  duration_seconds integer not null,
  budget integer not null,
  due_date date,
  attachment_urls text[] not null default '{}',
  is_public boolean not null default true,
  designated_creator_id uuid references profiles(id),
  status request_status not null default 'draft',
  payment_id uuid references payments(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.14 custom_video_applications -------------------------------------------
create table custom_video_applications (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references custom_video_requests(id) on delete cascade,
  creator_id uuid not null references profiles(id),
  proposal_message text,
  proposed_price integer,
  status application_status not null default 'applied',
  created_at timestamptz not null default now()
);

-- 6.15 custom_video_deliveries ---------------------------------------------
create table custom_video_deliveries (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references custom_video_requests(id) on delete cascade,
  creator_id uuid not null references profiles(id),
  video_url text not null,
  message text,
  status delivery_status not null default 'submitted',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.16 ad_campaigns --------------------------------------------------------
create table ad_campaigns (
  id uuid primary key default gen_random_uuid(),
  advertiser_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  description text default '',
  campaign_type campaign_type not null,
  platforms platform[] not null default '{}',
  category_id uuid references categories(id),
  video_required boolean not null default false,
  uploaded_video_url text,
  distribution_count integer not null default 0,
  target_keywords text,
  reference_links text,
  start_date date,
  end_date date,
  total_cost integer not null default 0,
  point_spent integer not null default 0,
  status campaign_status not null default 'draft',
  admin_memo text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_at timestamptz,
  published_at timestamptz
);

-- 6.17 campaign_applications -----------------------------------------------
-- [DEPRECATED] 레거시 캠페인 흐름. campaign_participations 로 통합됨.
--              신규 코드에서 읽기/쓰기 금지 (과거 데이터 보존용).
create table campaign_applications (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references ad_campaigns(id) on delete cascade,
  creator_id uuid not null references profiles(id),
  status campaign_app_status not null default 'applied',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.18 campaign_deliveries -------------------------------------------------
-- [DEPRECATED] 레거시 캠페인 흐름. campaign_participations 로 통합됨.
--              신규 코드에서 읽기/쓰기 금지 (과거 데이터 보존용).
create table campaign_deliveries (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references ad_campaigns(id) on delete cascade,
  creator_id uuid not null references profiles(id),
  platform platform not null,
  post_url text not null,
  proof_image_url text,
  submitted_video_url text,
  description text,
  status campaign_delivery_status not null default 'submitted',
  reward_amount integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.19 social_accounts (비밀번호 절대 저장 안함) ----------------------------
create table social_accounts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  platform platform not null,
  account_name text not null,
  channel_url text not null,
  follower_count integer not null default 0,
  verified_status verified_status not null default 'unverified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.20 payout_requests -----------------------------------------------------
create table payout_requests (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  amount integer not null,
  bank_name text not null,
  bank_account_number text not null,
  account_holder text not null,
  status payout_status not null default 'requested',
  admin_memo text,
  requested_at timestamptz not null default now(),
  processed_at timestamptz
);

-- 6.21 audit_logs ----------------------------------------------------------
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),
  action text not null,
  target_table text,
  target_id uuid,
  before_json jsonb,
  after_json jsonb,
  created_at timestamptz not null default now()
);


-- ===========================================================================
-- 6.22 ~ 6.40 : 로컬 JSON 스토어(src/lib/schema.ts Database)와 동기화된 추가 테이블
-- ---------------------------------------------------------------------------
-- PK 타입 주의: 로컬 스토어에서 nanoid/사람이 읽는 문자열 id를 쓰는 테이블은
-- text PK 를 사용한다. randomUUID() 로 만드는 테이블만 uuid PK 를 쓴다.
-- 기존 uuid 테이블(profiles/ad_campaigns/videos)을 참조하는 FK 는 uuid 유지.
-- ===========================================================================

-- 6.22 referral_rewards ----------------------------------------------------
create table referral_rewards (
  id uuid primary key default gen_random_uuid(),
  referrer_id uuid not null references profiles(id) on delete cascade,
  referee_id uuid not null references profiles(id) on delete cascade,
  amount bigint not null default 0,
  status referral_reward_status not null default 'PENDING',
  wallet_tx_id uuid references wallet_transactions(id),
  created_at timestamptz not null default now(),
  paid_at timestamptz
);

-- 6.23 campaign_participations (캠페인 참여 단일 모델) ---------------------
create table campaign_participations (
  id text primary key,
  campaign_id uuid not null references ad_campaigns(id) on delete cascade,
  creator_id uuid not null references profiles(id) on delete cascade,
  status campaign_participation_status not null default 'applied',
  participation_type text not null default 'deploy'
    check (participation_type in ('deploy','video_production')),
  video_url text,
  video_note text,
  deploy_link text,
  deploy_note text,
  -- 제작 참여자가 올린 원본 파일 (로컬 모드는 Base64, 운영은 스토리지 경로 권장)
  video_file_data text,
  video_file_name text,
  video_file_type text,
  rejection_reason text,
  applied_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (campaign_id, creator_id, participation_type)
);

-- 6.24 campaign_videos (배포용 영상 풀 / 1영상 1크리에이터 배타 분배) ------
create table campaign_videos (
  id uuid primary key default gen_random_uuid(),
  campaign_id uuid not null references ad_campaigns(id) on delete cascade,
  source campaign_video_source not null,
  title text,
  video_url text,
  file_data text,
  file_name text,
  file_type text,
  source_participation_id text references campaign_participations(id) on delete set null,
  produced_by_creator_id uuid references profiles(id) on delete set null,
  status campaign_video_status not null default 'unassigned',
  assigned_creator_id uuid references profiles(id) on delete set null,
  assigned_participation_id text references campaign_participations(id) on delete set null,
  assigned_at timestamptz,
  downloaded_at timestamptz,
  distributed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- 배타 분배 보장: 한 참여에 영상 1개
  unique (assigned_participation_id)
);

-- 6.25 campaign_comments (캠페인 공개 코멘트) ------------------------------
create table campaign_comments (
  id text primary key,
  campaign_id uuid not null references ad_campaigns(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  author_name text not null,
  author_role campaign_author_role not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- 6.26 campaign_direct_messages (광고주 <-> 크리에이터 1:1 쪽지) -----------
create table campaign_direct_messages (
  id text primary key,
  campaign_id uuid not null references ad_campaigns(id) on delete cascade,
  participation_id text not null references campaign_participations(id) on delete cascade,
  creator_id uuid not null references profiles(id) on delete cascade,
  from_role campaign_author_role not null,
  from_name text not null,
  content text not null,
  read boolean not null default false,
  created_at timestamptz not null default now()
);

-- 6.27 participation_comments (참여 건별 코멘트) ---------------------------
create table participation_comments (
  id text primary key,
  participation_id text not null references campaign_participations(id) on delete cascade,
  campaign_id uuid not null references ad_campaigns(id) on delete cascade,
  author_id uuid not null references profiles(id) on delete cascade,
  author_name text not null,
  author_role campaign_author_role not null,
  content text not null,
  created_at timestamptz not null default now()
);

-- 6.28 studio_requests (셀러 스튜디오 영상 의뢰 연동) ---------------------
create table studio_requests (
  id text primary key,
  title text not null,
  description text not null default '',
  budget bigint not null default 0,
  platform text[] not null default '{}',
  status studio_request_status not null default 'open',
  buyer_name text not null,
  buyer_id text not null,
  accepted_creator_id uuid references profiles(id) on delete set null,
  accepted_at timestamptz,
  source text not null default 'studio',
  created_at timestamptz not null default now()
);

-- 6.29 product_categories (쇼츠 커머스 상품 카테고리 3단) ------------------
create table product_categories (
  id text primary key,
  name text not null,
  parent_id text references product_categories(id) on delete cascade,
  level smallint not null check (level between 1 and 3),
  sort_order integer not null default 0,
  is_active boolean not null default true
);

-- 6.30 products ------------------------------------------------------------
create table products (
  id text primary key,
  product_code text not null unique,
  cafe24_product_no text,
  name text not null,
  category_id text references product_categories(id) on delete set null,
  retail_price bigint not null default 0,
  price bigint not null default 0,
  supply_price bigint not null default 0,
  stock integer not null default 0,
  options jsonb not null default '[]',
  summary text not null default '',
  description text not null default '',
  main_image_url text not null default '',
  additional_image_urls text[] not null default '{}',
  shipping_fee_type shipping_fee_type not null default 'free',
  shipping_fee bigint not null default 0,
  shipping_info text not null default '',
  brand text,
  manufacturer text,
  origin text,
  model_name text,
  keywords text[] not null default '{}',
  display_status product_display_status not null default 'displayed',
  sell_status product_sell_status not null default 'selling',
  commission_rate numeric(5,2) not null default 0,
  cafe24_sync_status cafe24_sync_status not null default 'not_synced',
  cafe24_synced_at timestamptz,
  cafe24_sync_error text,
  cafe24_mode cafe24_mode,
  created_by uuid references profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.31 creator_youtube_channels --------------------------------------------
create table creator_youtube_channels (
  id text primary key,
  creator_id uuid not null references profiles(id) on delete cascade,
  channel_name text not null,
  channel_url text not null,
  channel_handle text,
  subscriber_count bigint not null default 0,
  description text,
  verified_status verified_status not null default 'unverified',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.32 creator_shorts_links ------------------------------------------------
create table creator_shorts_links (
  id text primary key,
  creator_id uuid not null references profiles(id) on delete cascade,
  channel_id text references creator_youtube_channels(id) on delete set null,
  shorts_url text not null,
  title text not null default '',
  content_note text not null default '',
  linked_product_ids text[] not null default '{}',
  status shorts_commerce_status not null default 'draft',
  video_source shorts_video_source not null default 'self',
  source_video_id uuid references videos(id) on delete set null,
  source_video_title text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.33 product_orders (쇼츠 판매/발주) -------------------------------------
create table product_orders (
  id text primary key,
  order_no text not null unique,
  product_id text not null references products(id),
  product_name text not null,
  product_image text not null default '',
  creator_id uuid not null references profiles(id) on delete cascade,
  creator_name text not null,
  shorts_link_id text references creator_shorts_links(id) on delete set null,
  quantity integer not null default 1,
  unit_price bigint not null default 0,
  amount bigint not null default 0,
  commission_rate numeric(5,2) not null default 0,
  creator_commission bigint not null default 0,
  buyer_name text not null,
  buyer_phone text not null default '',
  zipcode text not null default '',
  address text not null default '',
  delivery_memo text not null default '',
  status order_status not null default 'paid',
  courier text,
  tracking_no text,
  cafe24_order_no text,
  ordered_at timestamptz not null default now(),
  shipped_at timestamptz,
  updated_at timestamptz not null default now()
);

-- 6.34 shorts_market_items (숏폼마켓 등록 영상) ----------------------------
create table shorts_market_items (
  id text primary key,
  creator_id uuid not null references profiles(id) on delete cascade,
  creator_name text not null,
  title text not null,
  description text not null default '',
  detail_description text not null default '',
  youtube_url text not null,
  embed_url text not null default '',
  thumbnail_url text not null default '',
  category shorts_market_category not null,
  tags text[] not null default '{}',
  price bigint not null default 0,
  views bigint not null default 0,
  status shorts_market_status not null default 'pending',
  reject_reason text,
  admin_memo text,
  approved_at timestamptz,
  rejected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.35 shorts_market_purchases (숏폼마켓 구매 내역) ------------------------
create table shorts_market_purchases (
  id uuid primary key default gen_random_uuid(),
  item_id text not null references shorts_market_items(id) on delete cascade,
  buyer_id uuid not null references profiles(id) on delete cascade,
  buyer_name text not null,
  creator_id uuid not null references profiles(id) on delete cascade,
  amount bigint not null default 0,
  platform_fee bigint not null default 0,
  creator_payout bigint not null default 0,
  paid_from shorts_market_payment_source not null,
  status shorts_market_purchase_status not null default 'completed',
  download_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- 동일 구매자가 같은 영상을 중복 구매하지 못하게 (환불 건은 재구매 허용)
create unique index uq_smp_item_buyer_completed
  on shorts_market_purchases(item_id, buyer_id)
  where status = 'completed';

-- 6.36 live_broadcasts (라이브커머스) --------------------------------------
create table live_broadcasts (
  id uuid primary key default gen_random_uuid(),
  creator_id uuid not null references profiles(id) on delete cascade,
  creator_name text not null,
  title text not null,
  description text not null default '',
  youtube_url text not null,
  embed_url text not null default '',
  status live_broadcast_status not null default 'scheduled',
  products text[] not null default '{}',
  broadcast_url text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.37 custom_requests (구매자 맞춤 영상 의뢰) -----------------------------
-- 로컬 스토어(CustomRequest)는 camelCase 필드를 쓴다. 아래는 snake_case 매핑.
create table custom_requests (
  id text primary key,
  buyer_id uuid not null references profiles(id) on delete cascade,
  -- 브랜드 정보
  brand_name text not null,
  industry text not null default '',
  website_url text,
  contact_name text not null default '',
  contact_email text not null default '',
  contact_phone text,
  -- 영상 사양
  title text not null,
  purpose text[] not null default '{}',
  platforms text[] not null default '{}',
  category text not null default '',
  video_length text not null default '',
  video_ratio text not null default '',
  deadline text not null default '',
  -- 크리에이티브
  video_style text[] not null default '{}',
  tone text[] not null default '{}',
  must_include text,
  must_exclude text,
  reference_urls text[] not null default '{}',
  -- 크리에이터·예산
  creator_size text not null default '',
  creator_gender text not null default '',
  creator_age text not null default '',
  delivery_count text not null default '',
  license text not null default '',
  exclusive_rights boolean not null default false,
  budget_range text not null default '',
  budget_amount bigint,
  -- 최종 확인
  public_description text not null default '',
  detail_description text not null default '',
  -- 메타
  status custom_request_status not null default 'pending',
  campaign_id uuid references ad_campaigns(id) on delete set null,
  applicant_count integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.38 buyer_wallets -------------------------------------------------------
create table buyer_wallets (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null unique references profiles(id) on delete cascade,
  point_balance bigint not null default 0,
  discount_balance bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6.39 buyer_point_transactions --------------------------------------------
create table buyer_point_transactions (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references profiles(id) on delete cascade,
  type buyer_point_tx_type not null,
  amount bigint not null,
  balance_after bigint not null,
  memo text,
  created_at timestamptz not null default now()
);

-- 6.40 buyer_wishlists -----------------------------------------------------
create table buyer_wishlists (
  id uuid primary key default gen_random_uuid(),
  buyer_id uuid not null references profiles(id) on delete cascade,
  video_id uuid not null references videos(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (buyer_id, video_id)
);

-- 인덱스 -------------------------------------------------------------------
create index idx_videos_status on videos(status);
create index idx_videos_creator on videos(creator_id);
create index idx_campaigns_status on ad_campaigns(status);
create index idx_wallet_tx_user on wallet_transactions(user_id);
create index idx_point_tx_advertiser on point_transactions(advertiser_id);
create index idx_payments_user on payments(user_id);

-- 추가 테이블 인덱스 -------------------------------------------------------
create index idx_referral_rewards_referrer on referral_rewards(referrer_id);
create index idx_participations_campaign on campaign_participations(campaign_id);
create index idx_participations_creator on campaign_participations(creator_id);
create index idx_participations_status on campaign_participations(status);
create index idx_campaign_videos_campaign on campaign_videos(campaign_id);
create index idx_campaign_videos_status on campaign_videos(campaign_id, status);
create index idx_campaign_comments_campaign on campaign_comments(campaign_id);
create index idx_campaign_dm_participation on campaign_direct_messages(participation_id);
create index idx_participation_comments_pt on participation_comments(participation_id);
create index idx_studio_requests_status on studio_requests(status);
create index idx_products_category on products(category_id);
create index idx_products_sell on products(sell_status, display_status);
create index idx_shorts_links_creator on creator_shorts_links(creator_id);
create index idx_product_orders_creator on product_orders(creator_id);
create index idx_product_orders_status on product_orders(status);
create index idx_smi_status on shorts_market_items(status);
create index idx_smi_creator on shorts_market_items(creator_id);
create index idx_smi_category on shorts_market_items(category);
create index idx_smp_buyer on shorts_market_purchases(buyer_id);
create index idx_smp_creator on shorts_market_purchases(creator_id);
create index idx_live_broadcasts_creator on live_broadcasts(creator_id);
create index idx_custom_requests_buyer on custom_requests(buyer_id);
create index idx_custom_requests_status on custom_requests(status);
create index idx_buyer_point_tx_buyer on buyer_point_transactions(buyer_id);
