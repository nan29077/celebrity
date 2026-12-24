"use client";

import { useState, type ReactNode } from "react";
import { Dialog } from "@/components/ui/dialog";
import { cn } from "@/lib/cn";
import { RoomArtwork } from "@/components/layout/building-theme";
import { formatPin, isValidPinFormat, type GiftCardBrand, type ServiceDef } from "@/lib/service-payment/catalog";

// ===========================================================================
// 서비스 이용대금 결제 화면 전용 UI 조각
// ===========================================================================

type P = { size?: number; className?: string };

function Svg({ size = 18, className, children }: P & { children: ReactNode }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {children}
    </svg>
  );
}

export const Ico = {
  Card: (p: P) => (
    <Svg {...p}>
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <path d="M2 10h20M6 15h4" />
    </Svg>
  ),
  Gift: (p: P) => (
    <Svg {...p}>
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7" />
      <path d="M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5" />
    </Svg>
  ),
  Help: (p: P) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="10" />
      <path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h.01" />
    </Svg>
  ),
  Cart: (p: P) => (
    <Svg {...p}>
      <circle cx="8" cy="21" r="1" />
      <circle cx="19" cy="21" r="1" />
      <path d="M2 2h3l2.7 12.4a2 2 0 0 0 2 1.6h9.7a2 2 0 0 0 2-1.6L23 6H6" />
    </Svg>
  ),
  Copy: (p: P) => (
    <Svg {...p}>
      <rect x="9" y="9" width="13" height="13" rx="2" />
      <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
    </Svg>
  ),
  Check: (p: P) => (
    <Svg {...p}>
      <path d="M20 6 9 17l-5-5" />
    </Svg>
  ),
  CheckCircle: (p: P) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="10" />
      <path d="m8 12 3 3 5-6" />
    </Svg>
  ),
  X: (p: P) => (
    <Svg {...p}>
      <path d="M18 6 6 18M6 6l12 12" />
    </Svg>
  ),
  Minus: (p: P) => (
    <Svg {...p}>
      <path d="M5 12h14" />
    </Svg>
  ),
  Plus: (p: P) => (
    <Svg {...p}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  Bank: (p: P) => (
    <Svg {...p}>
      <path d="M3 21h18M4 10h16M12 3l9 5H3l9-5zM6 10v8M10 10v8M14 10v8M18 10v8" />
    </Svg>
  ),
  Clock: (p: P) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </Svg>
  ),
  Alert: (p: P) => (
    <Svg {...p}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 8v4M12 16h.01" />
    </Svg>
  ),
  Chevron: (p: P) => (
    <Svg {...p}>
      <path d="m6 9 6 6 6-6" />
    </Svg>
  ),
};

export function ServiceThumb({ room }: { room: ServiceDef["room"] }) {
  return (
    <span className="block size-12 shrink-0 overflow-hidden rounded-xl ring-1 ring-accent-100">
      <RoomArtwork room={room} />
    </span>
  );
}

/** 결제 수단을 고르는 큰 탭. 서비스 이용대금과 포인트 충전에서 함께 쓴다. */
export function MethodTabs<K extends string>({ label, tabs, value, onChange, compact }: {
  /** 좁은 결제 카드 안에서는 넓은 화면에서도 아이콘을 위에 둔다. */
  compact?: boolean;
  label: string;
  tabs: { key: K; title: string; desc: string; icon: (p: P) => React.JSX.Element; disabled?: boolean }[];
  value: K;
  onChange: (key: K) => void;
}) {
  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-2xl border border-gray-200 bg-white" role="group" aria-label={label}>
      {tabs.map(({ key, title, desc, icon: Icon, disabled }) => {
        const active = value === key;
        return (
          <button
            key={key}
            type="button"
            disabled={disabled}
            onClick={() => onChange(key)}
            aria-pressed={active}
            className={cn(
              "flex min-h-20 flex-col items-center justify-center gap-1.5 px-2 py-3 text-center transition focus-visible:-outline-offset-4",
              !compact && "sm:min-h-24 sm:flex-row sm:gap-5 sm:px-5 sm:text-left",
              active ? "bg-gradient-to-r from-accent-600 to-accent-700 text-white focus-visible:outline-white" : "text-gray-900 hover:bg-accent-50",
              disabled && "cursor-not-allowed opacity-40"
            )}
          >
            <Icon size={30} className={cn("shrink-0", !active && "text-accent-600")} />
            <span className="min-w-0 break-keep">
              <span className={cn("block text-[15px] font-extrabold", !compact && "sm:text-lg")}>{title}</span>
              <span className={cn("mt-0.5 block text-xs leading-snug", !compact && "sm:text-sm", active ? "text-white" : "text-gray-600")}>{disabled ? "현재 이용할 수 없습니다" : desc}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

export function GiftBrandSelect({ brands, value, onChange }: { brands: GiftCardBrand[]; value: string; onChange: (key: string) => void }) {
  if (!brands.length) return <p className="text-sm text-gray-500">현재 사용 가능한 상품권이 없습니다.</p>;
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-bold text-gray-900">상품권 종류 선택</span>
      <span className="relative flex h-12 items-center overflow-hidden rounded-xl border border-gray-200 bg-white focus-within:border-accent-400 focus-within:ring-2 focus-within:ring-accent-100">
        <span className="pointer-events-none grid h-full w-12 shrink-0 place-items-center border-r border-gray-200 bg-accent-50 text-accent-700">
          <Ico.Gift size={20} />
        </span>
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-full w-full flex-1 cursor-pointer appearance-none bg-transparent pl-4 pr-11 text-sm font-semibold text-gray-900 outline-none"
        >
          {brands.map(({ key, label }) => <option key={key} value={key}>{label}</option>)}
        </select>
        <Ico.Chevron size={18} className="pointer-events-none absolute right-4 text-gray-600" />
      </span>
    </label>
  );
}

/** 보유 상품권 PIN 입력. 종류는 PIN으로 확인하므로 따로 고르지 않는다. */
export function GiftPinForm({ pin, onPinChange, onSubmit, disabled, busy, stacked, submitLabel, notes }: {
  pin: string;
  onPinChange: (pin: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  busy?: boolean;
  stacked?: boolean;
  submitLabel: string;
  notes: ReactNode[];
}) {
  const blocked = disabled || !isValidPinFormat(pin);
  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!blocked) onSubmit();
      }}
    >
      <div className={cn("flex flex-col gap-2", !stacked && "sm:flex-row")}>
        <input
          value={pin}
          onChange={(e) => onPinChange(formatPin(e.target.value).slice(0, 19))}
          aria-label="상품권 PIN 번호"
          placeholder="PIN 번호 (예: XXXX-XXXX-XXXX-XXXX)"
          className="h-12 w-full min-w-0 shrink-0 rounded-xl border border-gray-200 bg-white px-4 text-sm font-semibold tabular-nums text-gray-900 placeholder:font-normal placeholder:text-gray-500 focus:border-accent-400 focus:outline-none focus:ring-2 focus:ring-accent-100 sm:shrink"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
        />
        <button type="submit" disabled={blocked} className="brand-primary h-12 shrink-0 px-6 text-[15px] disabled:opacity-40">
          {busy ? "확인 중..." : submitLabel}
        </button>
      </div>
      <InfoList items={notes} />
    </form>
  );
}

/** 결제·충전 내역 위에 붙는 탭 */
export function HistoryTabs<K extends string>({ tabs, value, onChange }: { tabs: { key: K; label: string; count: number }[]; value: K; onChange: (key: K) => void }) {
  return (
    <div className="grid grid-cols-2 sm:flex" role="group" aria-label="내역 종류">
      {tabs.map(({ key, label, count }) => (
        <button
          key={key}
          type="button"
          onClick={() => onChange(key)}
          aria-pressed={value === key}
          className="min-h-12 break-keep border border-b-0 border-gray-200 bg-white px-1 text-sm font-bold text-gray-600 transition first:rounded-tl-2xl last:rounded-tr-2xl hover:text-accent-700 aria-pressed:border-accent-700 aria-pressed:bg-accent-700 aria-pressed:text-white sm:min-w-[170px] sm:px-5"
        >
          {label} <span className="ml-1 text-xs">{count}</span>
        </button>
      ))}
    </div>
  );
}

export function StepHeader({ n, title, desc }: { n: number; title: string; desc?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-700 text-sm font-black text-white">{n}</span>
      <div>
        <h2 className="text-lg font-extrabold leading-7 text-gray-900">{title}</h2>
        {desc && <p className="mt-0.5 text-[13px] text-gray-500">{desc}</p>}
      </div>
    </div>
  );
}

export function Checkbox({ checked }: { checked: boolean }) {
  return (
    <span
      className={cn(
        "flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition",
        checked ? "border-accent-400 bg-accent-600 text-white" : "border-gray-200 bg-transparent"
      )}
    >
      {checked && <Ico.Check size={14} />}
    </span>
  );
}

export function Stepper({ value, min = 1, max, onChange, unit }: { value: number; min?: number; max: number; onChange: (v: number) => void; unit?: string }) {
  const clamp = (v: number) => Math.max(min, Math.min(max, Number.isFinite(v) ? Math.floor(v) : min));
  return (
    <div className="inline-flex items-center gap-1.5">
      <div className="inline-flex h-11 items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
        <button type="button" onClick={() => onChange(clamp(value - 1))} disabled={value <= min} className="flex h-full w-10 items-center justify-center text-gray-600 hover:bg-accent-50 disabled:opacity-30" aria-label="감소">
          <Ico.Minus size={14} />
        </button>
        <input
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value.replace(/\D/g, "")) || min))}
          className="h-full w-12 border-x border-gray-200 bg-transparent text-center text-sm font-bold text-gray-900 outline-none"
          aria-label="수량"
        />
        <button type="button" onClick={() => onChange(clamp(value + 1))} disabled={value >= max} className="flex h-full w-10 items-center justify-center text-gray-600 hover:bg-accent-50 disabled:opacity-30" aria-label="증가">
          <Ico.Plus size={14} />
        </button>
      </div>
      {unit && <span className="text-xs text-gray-500">{unit}</span>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; wide?: boolean }) {
  if (!open) return null;
  return (
    <Dialog label={title || "결제 결과"} onClose={onClose} className={wide ? "sm:max-w-2xl" : "sm:max-w-md"}>
      {children}
    </Dialog>
  );
}

export function CopyButton({ text, label = "복사" }: { text: string; label?: string }) {
  const [done, setDone] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      ta.remove();
    }
    setDone(true);
    setTimeout(() => setDone(false), 1500);
  };
  return (
    <button type="button" onClick={copy} className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-gray-200 px-3 py-1 text-xs font-semibold text-gray-600 hover:bg-accent-50">
      {done ? <Ico.Check size={12} className="text-green-700" /> : <Ico.Copy size={12} />}
      {done ? "복사됨" : label}
    </button>
  );
}

export function InfoList({ items, tone = "default" }: { items: ReactNode[]; tone?: "default" | "amber" }) {
  return (
    <ul className={cn("space-y-1 rounded-xl px-4 py-3 text-[13px] leading-relaxed", tone === "amber" ? "bg-accent-400/[0.07] text-accent-700" : "bg-gray-100 text-gray-500")}>
      {items.map((it, i) => (
        <li key={i} className="flex gap-2">
          <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-current opacity-70" />
          <span>{it}</span>
        </li>
      ))}
    </ul>
  );
}

export const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
