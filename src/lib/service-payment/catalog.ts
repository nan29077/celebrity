// ===========================================================================
// 서비스 이용대금 카탈로그 (서비스 이용약관 제7조 기준)
// ---------------------------------------------------------------------------
// 클라이언트/서버 공용 순수 모듈. 화면 표시와 서버 금액 계산이 같은 정의를 쓴다.
// 서버는 클라이언트가 보낸 금액을 절대 신뢰하지 않고 이 카탈로그로 재계산한다.
// ===========================================================================

export type ServiceIconKey = "sparkles" | "film" | "book" | "megaphone" | "shopping" | "package";

export interface ServiceOption {
  key: string;
  label: string;
  price: number;
  hint?: string;
}

export interface SnsChannel {
  key: string;
  label: string;
}

export type ServicePricing =
  | { kind: "options"; unit: string; options: ServiceOption[] }
  | { kind: "sns"; unit: string; perChannel: number; channels: SnsChannel[] }
  | { kind: "quote"; label: string };

export interface ServiceDef {
  key: string;
  name: string;
  description: string;
  priceLabel: string;
  icon: ServiceIconKey;
  /** 아이콘 타일 그라데이션 (tailwind classes) */
  tile: string;
  pricing: ServicePricing;
  maxQuantity: number;
}

export const SNS_CHANNELS: SnsChannel[] = [
  { key: "instagram", label: "Instagram" },
  { key: "tiktok", label: "TikTok" },
  { key: "youtube", label: "YouTube Shorts" },
  { key: "facebook", label: "Facebook" },
];

export const SERVICE_CATALOG: ServiceDef[] = [
  {
    key: "ai_video",
    name: "AI 맞춤 영상 제작",
    description: "쇼츠/릴스/유튜브 등 플랫폼 최적화 영상 제작",
    priceLabel: "3,000원 ~ 12,000원 / 편",
    icon: "sparkles",
    tile: "from-indigo-500 to-purple-600",
    pricing: {
      kind: "options",
      unit: "편",
      options: [
        { key: "15s", label: "15초", price: 3000 },
        { key: "30s", label: "30초", price: 6000 },
        { key: "60s", label: "60초", price: 9000 },
        { key: "90s", label: "90초", price: 12000 },
      ],
    },
    maxQuantity: 100,
  },
  {
    key: "video_content",
    name: "영상 콘텐츠 구매",
    description: "다양한 영상 콘텐츠 구매",
    priceLabel: "3,000원 ~ 10,000원 / 편",
    icon: "film",
    tile: "from-orange-500 to-rose-600",
    pricing: {
      kind: "options",
      unit: "편",
      options: [
        { key: "30s", label: "30초 이하", price: 3000 },
        { key: "60s", label: "60초 이하", price: 5000 },
        { key: "90s", label: "90초 이하", price: 7000 },
        { key: "long", label: "90초 초과", price: 10000 },
      ],
    },
    maxQuantity: 100,
  },
  {
    key: "ai_story",
    name: "AI 스토리 콘텐츠 제작",
    description: "브랜드 맞춤 스토리 콘텐츠 제작",
    priceLabel: "30,000원 ~ 60,000원 / 건",
    icon: "book",
    tile: "from-violet-500 to-fuchsia-600",
    pricing: {
      kind: "options",
      unit: "건",
      options: [
        { key: "basic", label: "베이직 (8p)", price: 30000 },
        { key: "standard", label: "스탠다드 (12p)", price: 45000 },
        { key: "premium", label: "프리미엄 (16p)", price: 60000 },
      ],
    },
    maxQuantity: 20,
  },
  {
    key: "sns_campaign",
    name: "SNS 캠페인 배포 광고",
    description: "SNS 채널 광고 배포 (크리에이터 1명)",
    priceLabel: "10,000원 ~ 40,000원 / 크리에이터 1명",
    icon: "megaphone",
    tile: "from-pink-500 to-accent-500",
    pricing: { kind: "sns", unit: "명", perChannel: 10000, channels: SNS_CHANNELS },
    maxQuantity: 100,
  },
  {
    key: "shorts_commerce_ad",
    name: "쇼츠 커머스 광고",
    description: "성과형 수수료 또는 별도 협의",
    priceLabel: "협의 필요",
    icon: "shopping",
    tile: "from-slate-600 to-slate-800",
    pricing: { kind: "quote", label: "협의 필요" },
    maxQuantity: 1,
  },
  {
    key: "full_care",
    name: "풀케어 패키지",
    description: "서비스 범위에 따른 별도 견적",
    priceLabel: "별도 견적",
    icon: "package",
    tile: "from-accent-500 to-yellow-700",
    pricing: { kind: "quote", label: "별도 견적" },
    maxQuantity: 1,
  },
];

export function findService(key: string): ServiceDef | undefined {
  return SERVICE_CATALOG.find((s) => s.key === key);
}

/** 클라이언트 → 서버로 전달되는 선택값 (금액 미포함) */
export interface ServiceSelection {
  service_key: string;
  option_key?: string | null;
  channels?: string[];
  quantity: number;
  note?: string | null;
}

/** 서버/클라이언트 공용 계산 결과 (ServiceOrderItem 과 동일 형태) */
export interface ComputedServiceItem {
  service_key: string;
  service_name: string;
  option_key: string | null;
  option_label: string | null;
  unit_price: number;
  quantity: number;
  unit_label: string;
  amount: number;
  is_quote: boolean;
  note: string | null;
}

export function computeServiceItem(
  sel: ServiceSelection
): { ok: true; item: ComputedServiceItem } | { ok: false; message: string } {
  const def = findService(sel.service_key);
  if (!def) return { ok: false, message: "존재하지 않는 서비스입니다." };
  const qty = Math.floor(Number(sel.quantity));
  const note = sel.note ? String(sel.note).slice(0, 500) : null;

  if (def.pricing.kind === "quote") {
    return {
      ok: true,
      item: {
        service_key: def.key,
        service_name: def.name,
        option_key: null,
        option_label: def.pricing.label,
        unit_price: 0,
        quantity: 1,
        unit_label: "건",
        amount: 0,
        is_quote: true,
        note,
      },
    };
  }

  if (!Number.isFinite(qty) || qty < 1 || qty > def.maxQuantity) {
    return { ok: false, message: `${def.name}: 수량은 1~${def.maxQuantity} 사이로 입력하세요.` };
  }

  if (def.pricing.kind === "options") {
    const opt = def.pricing.options.find((o) => o.key === sel.option_key);
    if (!opt) return { ok: false, message: `${def.name}: 옵션을 선택하세요.` };
    return {
      ok: true,
      item: {
        service_key: def.key,
        service_name: def.name,
        option_key: opt.key,
        option_label: opt.label,
        unit_price: opt.price,
        quantity: qty,
        unit_label: def.pricing.unit,
        amount: opt.price * qty,
        is_quote: false,
        note,
      },
    };
  }

  // sns: 채널 수 × 채널 단가 × 크리에이터 수
  const valid = new Set(def.pricing.channels.map((c) => c.key));
  const chosen = Array.from(new Set((sel.channels ?? []).filter((c) => valid.has(c))));
  if (chosen.length === 0) return { ok: false, message: `${def.name}: 배포 채널을 1개 이상 선택하세요.` };
  const unit = def.pricing.perChannel * chosen.length;
  const labels = def.pricing.channels.filter((c) => chosen.includes(c.key)).map((c) => c.label);
  return {
    ok: true,
    item: {
      service_key: def.key,
      service_name: def.name,
      option_key: chosen.join(","),
      option_label: `${labels.join("·")} (${chosen.length}채널)`,
      unit_price: unit,
      quantity: qty,
      unit_label: "명",
      amount: unit * qty,
      is_quote: false,
      note,
    },
  };
}

export function computeServiceItems(
  sels: ServiceSelection[]
):
  | { ok: true; items: ComputedServiceItem[]; payable: ComputedServiceItem[]; quotes: ComputedServiceItem[]; total: number }
  | { ok: false; message: string } {
  if (!Array.isArray(sels) || sels.length === 0) return { ok: false, message: "이용하실 서비스를 선택하세요." };
  const seen = new Set<string>();
  const items: ComputedServiceItem[] = [];
  for (const s of sels) {
    if (seen.has(s.service_key)) return { ok: false, message: "중복 선택된 서비스가 있습니다." };
    seen.add(s.service_key);
    const r = computeServiceItem(s);
    if (!r.ok) return r;
    items.push(r.item);
  }
  const payable = items.filter((i) => !i.is_quote);
  const quotes = items.filter((i) => i.is_quote);
  const total = payable.reduce((sum, i) => sum + i.amount, 0);
  return { ok: true, items, payable, quotes, total };
}

// --- 상품권 ----------------------------------------------------------------
export interface GiftCardBrand {
  key: string;
  label: string;
}

export const GIFT_CARD_BRANDS: GiftCardBrand[] = [
  { key: "lotte", label: "롯데상품권" },
  { key: "emart", label: "이마트상품권" },
  { key: "other", label: "기타 제휴 상품권" },
  { key: "shinsegae", label: "신세계상품권" },
  { key: "hyundai", label: "현대백화점상품권" },
  { key: "cultureland", label: "컬쳐랜드 문화상품권" },
  { key: "booknlife", label: "도서문화상품권" },
];

export const DEFAULT_GIFT_CARD_AMOUNTS = [50000, 100000, 300000, 500000, 10000];

export function giftCardBrandLabel(key: string): string {
  return GIFT_CARD_BRANDS.find((b) => b.key === key)?.label ?? key;
}

/** PIN 정규화: 대소문자 무시, 하이픈/공백 제거 */
export function normalizePin(pin: string): string {
  return String(pin ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** 16자리 영숫자 PIN 형식 검사 */
export function isValidPinFormat(pin: string): boolean {
  return /^[A-Z0-9]{16}$/.test(normalizePin(pin));
}

export function formatPin(pin: string): string {
  const n = normalizePin(pin);
  return n.match(/.{1,4}/g)?.join("-") ?? n;
}

export function maskPin(pin: string): string {
  const n = normalizePin(pin);
  if (n.length < 8) return "****";
  return `${n.slice(0, 4)}-****-****-${n.slice(-4)}`;
}

// --- 표시용 라벨 -------------------------------------------------------------
export const SERVICE_ORDER_STATUS_LABELS: Record<string, { label: string; tone: "gray" | "green" | "yellow" | "red" | "blue" | "purple" }> = {
  awaiting_deposit: { label: "입금 대기", tone: "yellow" },
  paid: { label: "결제 완료", tone: "green" },
  quote_requested: { label: "견적 대기", tone: "blue" },
  cancelled: { label: "취소", tone: "gray" },
  expired: { label: "기한 만료", tone: "gray" },
  refunded: { label: "환불", tone: "red" },
};

export const SERVICE_PROGRESS_LABELS: Record<string, { label: string; tone: "yellow" | "blue" | "green" }> = {
  received: { label: "작업 접수", tone: "yellow" },
  working: { label: "작업 진행 중", tone: "blue" },
  done: { label: "작업 완료", tone: "green" },
};

export const SERVICE_PAYMENT_METHOD_LABELS: Record<string, string> = {
  bank_transfer: "계좌이체",
  gift_card: "상품권 사용",
  quote: "견적 요청",
};

export const GIFT_CARD_STATUS_LABELS: Record<string, { label: string; tone: "gray" | "green" | "yellow" | "red" | "blue" | "purple" }> = {
  active: { label: "사용 가능", tone: "green" },
  used: { label: "사용 완료", tone: "gray" },
  expired: { label: "만료", tone: "gray" },
  void: { label: "사용 중지", tone: "red" },
};

export const GIFT_CARD_SOURCE_LABELS: Record<string, string> = {
  purchased: "구매",
  registered: "PIN 등록",
  issued: "지급",
};
