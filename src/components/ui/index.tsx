import { Inbox } from "lucide-react";
import * as React from "react";
import Link from "next/link";
import { cn } from "@/lib/cn";
import { payoutLabel, statusLabel, statusTone, type BadgeTone } from "@/lib/labels";

// ===========================================================================
// 경량 UI 프리미티브 (shadcn 스타일, Tailwind 기반)
// ===========================================================================

// --- Button -------------------------------------------------------------
type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonSize = "sm" | "md" | "lg";

const btnBase =
  "inline-flex max-w-full items-center justify-center gap-2 rounded-full font-semibold leading-snug break-keep text-center transition active:scale-[.98] disabled:opacity-50 disabled:pointer-events-none focus-visible:ring-2 focus-visible:ring-accent-400/30";
const btnVariants: Record<ButtonVariant, string> = {
  primary: "brand-primary",
  secondary: "bg-accent-50 text-accent-700 hover:bg-accent-100",
  outline: "border border-gray-200 bg-white text-gray-700 hover:bg-accent-50",
  ghost: "text-gray-600 hover:bg-accent-50 hover:text-accent-700",
  danger: "border border-red-200 bg-red-50 text-red-700 hover:bg-red-100",
};
const btnSizes: Record<ButtonSize, string> = {
  sm: "min-h-11 px-3.5 py-2 text-sm lg:min-h-9",
  md: "min-h-11 px-5 py-2 text-sm",
  lg: "min-h-12 px-6 py-2.5 text-base",
};

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      className={cn(btnBase, btnVariants[variant], btnSizes[size], className)}
      {...props}
    />
  );
}

export function LinkButton({
  href,
  variant = "primary",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={cn(btnBase, btnVariants[variant], btnSizes[size], className)}
    >
      {children}
    </Link>
  );
}

// --- Card ---------------------------------------------------------------
export function Card({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "ws-card min-w-0 rounded-2xl border border-[var(--rule)] bg-white p-5",
        className
      )}
    >
      {children}
    </div>
  );
}

export function StatCard({
  label,
  value,
  accent = "purple",
}: {
  label: string;
  value: string;
  accent?: "purple" | "pink" | "yellow" | "gray";
}) {
  const marker = { purple: "bg-violet-400", pink: "bg-accent-500", yellow: "bg-orange-400", gray: "bg-teal-400" };
  return (
    <div className="ws-stat ws-card rounded-2xl border border-[var(--rule)] bg-white p-5">
      <div className="flex items-center gap-2 text-sm font-medium text-gray-600">
        <span className={cn("h-2 w-2 shrink-0 rounded-full", marker[accent])} />{label}
      </div>
      <div className="mt-2 text-xl font-extrabold tracking-tight text-gray-900 sm:text-2xl">{value}</div>
    </div>
  );
}

// --- Inputs -------------------------------------------------------------
export function Label({
  children,
  htmlFor,
  required,
}: {
  children: React.ReactNode;
  htmlFor?: string;
  required?: boolean;
}) {
  return (
    <label htmlFor={htmlFor} className="mb-2 block text-sm font-semibold text-gray-600">
      {children}
      {required && <span className="ml-0.5 text-red-500">*</span>}
    </label>
  );
}

const inputCls =
  "min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-accent-400 focus:outline-none focus:ring-2 focus:ring-accent-400/20";

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn(inputCls, className)} {...props} />;
});

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, ...props }, ref) {
  return (
    <textarea ref={ref} className={cn(inputCls, "min-h-[90px]", className)} {...props} />
  );
});

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...props }, ref) {
  return (
    <select ref={ref} className={cn(inputCls, className)} {...props}>
      {children}
    </select>
  );
});

export function Field({
  label,
  htmlFor,
  required,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor?: string;
  required?: boolean;
  hint?: string;
  children: React.ReactNode;
  className?: string;
}) {
  // 라벨을 첫 입력칸에 연결한다. 화면 읽기 프로그램이 칸 이름을 읽고, 라벨을 눌러도 입력할 수 있다.
  const autoId = React.useId();
  let target = htmlFor;
  const content = React.Children.map(children, (child) => {
    if (target || !React.isValidElement<{ id?: string }>(child)) return child;
    if (child.type !== Input && child.type !== Textarea && child.type !== Select) return child;
    target = child.props.id ?? autoId;
    return React.cloneElement(child, { id: target });
  });
  return (
    <div className={className}>
      <Label htmlFor={target} required={required}>
        {label}
      </Label>
      {content}
      {hint && <p className="mt-1 text-xs text-gray-500">{hint}</p>}
    </div>
  );
}

// --- Badge --------------------------------------------------------------
const toneCls: Record<BadgeTone, string> = {
  gray: "bg-gray-100 text-gray-600",
  green: "bg-green-50 text-green-700",
  yellow: "bg-amber-50 text-amber-800",
  red: "bg-red-50 text-red-700",
  blue: "bg-blue-50 text-blue-700",
  purple: "bg-purple-50 text-purple-700",
};

export function Badge({
  children,
  tone = "gray",
  className,
}: {
  children: React.ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold",
        toneCls[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

/** 상태값 문자열 -> 한글 뱃지 */
export function StatusBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{statusLabel(status)}</Badge>;
}

/** 출금 신청은 같은 paid라도 결제가 아니라 이체를 마친 상태다. */
export function PayoutBadge({ status }: { status: string }) {
  return <Badge tone={statusTone(status)}>{payoutLabel(status)}</Badge>;
}

// --- Table --------------------------------------------------------------
type CellProps = { children?: React.ReactNode; className?: string; label?: string };
type Row = React.ReactElement<{ children: React.ReactElement<CellProps>[] }>;

// 데스크톱 열 제목과 모바일 행 안의 항목명이 같은 원본을 사용한다.
export function Table({ columns, children }: { columns: string[]; children: Row | Row[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--rule)] bg-white">
      <table className="ws-records w-full text-left text-sm">
        <thead>
          <tr>{columns.map(label => (
            <th key={label} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold text-gray-500">{label}</th>
          ))}</tr>
        </thead>
        <tbody>
          {React.Children.map(children, row => React.cloneElement(row, {
            children: React.Children.map(row.props.children, (cell, index) =>
              React.cloneElement(cell, { label: columns[index] })
            ),
          }))}
        </tbody>
      </table>
    </div>
  );
}
export function Td({ children, className, label }: CellProps) {
  return (
    <td data-label={label} className={cn("whitespace-nowrap border-t border-gray-200 px-4 py-3 text-gray-600", className)}>
      <div className="ws-value">{children}</div>
    </td>
  );
}

// --- Empty state --------------------------------------------------------
export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="ws-empty flex flex-col items-center justify-center rounded-2xl border border-dashed border-gray-200 bg-white px-5 py-9 text-center sm:py-14">
      <div className="rounded-2xl bg-accent-50 p-4 text-accent-600"><Inbox size={28} /></div>
      <h3 className="mt-3 text-base font-semibold text-gray-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm text-gray-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// --- Section heading ----------------------------------------------------
export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="ws-title mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold text-gray-900">{title}</h1>
        {description && <p className="mt-1 text-sm text-gray-500">{description}</p>}
      </div>
      {action && <div className="ws-actions">{action}</div>}
    </div>
  );
}
