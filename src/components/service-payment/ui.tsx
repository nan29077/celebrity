"use client";

import { useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import type { ServiceIconKey } from "@/lib/service-payment/catalog";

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

const SERVICE_ICONS: Record<ServiceIconKey, (p: P) => React.JSX.Element> = {
  sparkles: (p) => (
    <Svg {...p}>
      <path d="M12 3l1.9 5.8L20 10.7l-6.1 1.9L12 18.5l-1.9-5.9L4 10.7l6.1-1.9z" />
      <path d="M19 3v4M17 5h4M5 17v4M3 19h4" />
    </Svg>
  ),
  film: (p) => (
    <Svg {...p}>
      <rect x="2" y="3" width="20" height="18" rx="2" />
      <path d="M7 3v18M17 3v18M2 8h5M17 8h5M2 16h5M17 16h5M2 12h20" />
    </Svg>
  ),
  book: (p) => (
    <Svg {...p}>
      <path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2zM22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z" />
    </Svg>
  ),
  megaphone: (p) => (
    <Svg {...p}>
      <path d="m3 11 18-5v12L3 14v-3zM11.6 16.8a3 3 0 1 1-5.8-1.6" />
    </Svg>
  ),
  shopping: (p) => (
    <Svg {...p}>
      <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4zM3 6h18M16 10a4 4 0 0 1-8 0" />
    </Svg>
  ),
  package: (p) => (
    <Svg {...p}>
      <path d="m7.5 4.3 9 5.2M21 8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4a2 2 0 0 0 1-1.7z" />
      <path d="M3.3 7 12 12l8.7-5M12 22V12" />
    </Svg>
  ),
};

export function ServiceTile({ icon, tile, size = 40 }: { icon: ServiceIconKey; tile: string; size?: number }) {
  const I = SERVICE_ICONS[icon];
  return (
    <div
      className={cn("flex shrink-0 items-center justify-center rounded-xl bg-gradient-to-br text-white shadow-inner ring-1 ring-gray-200", tile)}
      style={{ width: size, height: size }}
    >
      <I size={Math.round(size * 0.5)} />
    </div>
  );
}

export function StepHeader({ n, title, desc }: { n: number; title: string; desc?: string }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent-100 text-sm font-black text-accent-700">{n}</span>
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
      <div className="inline-flex h-9 items-center overflow-hidden rounded-lg border border-gray-200 bg-gray-50">
        <button type="button" onClick={() => onChange(clamp(value - 1))} disabled={value <= min} className="flex h-full w-9 items-center justify-center text-gray-600 hover:bg-accent-50 disabled:opacity-30" aria-label="감소">
          <Ico.Minus size={14} />
        </button>
        <input
          inputMode="numeric"
          value={value}
          onChange={(e) => onChange(clamp(Number(e.target.value.replace(/\D/g, "")) || min))}
          className="h-full w-12 border-x border-gray-200 bg-transparent text-center text-sm font-bold text-gray-900 outline-none"
          aria-label="수량"
        />
        <button type="button" onClick={() => onChange(clamp(value + 1))} disabled={value >= max} className="flex h-full w-9 items-center justify-center text-gray-600 hover:bg-accent-50 disabled:opacity-30" aria-label="증가">
          <Ico.Plus size={14} />
        </button>
      </div>
      {unit && <span className="text-xs text-gray-500">{unit}</span>}
    </div>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: string; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal>
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} />
      <div className={cn("relative max-h-[92vh] w-full overflow-y-auto rounded-t-2xl border border-gray-200 bg-white p-6 shadow-2xl sm:rounded-2xl", wide ? "sm:max-w-2xl" : "sm:max-w-md")}>
        <div className="mb-4 flex items-start justify-between gap-4">
          {title ? <h3 className="text-lg font-extrabold text-gray-900">{title}</h3> : <span />}
          <button type="button" onClick={onClose} className="-m-1 rounded-lg p-1 text-gray-500 hover:bg-accent-50 hover:text-accent-700" aria-label="닫기">
            <Ico.X size={18} />
          </button>
        </div>
        {children}
      </div>
    </div>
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
    <button type="button" onClick={copy} className="inline-flex items-center gap-1 rounded-lg border border-gray-200 px-2 py-1 text-xs font-semibold text-gray-600 hover:bg-accent-50">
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
