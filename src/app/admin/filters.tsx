import Link from "next/link";
import { cn } from "@/lib/cn";

type Option = {
  label: string;
  count?: number;
  active: boolean;
} & ({ href: string } | { onSelect: () => void });

/** Keep every filter visible on narrow screens, including the selected count. */
export function AdminFilters({ label, options }: { label: string; options: Option[] }) {
  return (
    <div
      role="group"
      aria-label={label}
      className={cn(
        "grid gap-2 sm:flex sm:flex-wrap",
        options.length % 3 === 0 ? "grid-cols-3" : "grid-cols-2"
      )}
    >
      {options.map(option => {
        const className = cn(
          "flex min-h-11 flex-wrap items-center justify-center gap-x-1.5 rounded-full border px-1 py-1.5 text-[13px] font-semibold transition sm:px-4 sm:text-sm",
          option.active
            ? "brand-primary border-transparent"
            : "border-gray-200 bg-white text-gray-600 hover:border-accent-200 hover:text-accent-700"
        );
        const content = (
          <>
            <span className="break-keep">{option.label}</span>
            {option.count != null && (
              <span className={cn("rounded-full px-1.5 py-0.5 text-xs tabular-nums", option.active ? "bg-white/25" : "bg-gray-100")}>
                {option.count}
              </span>
            )}
          </>
        );
        return "href" in option ? (
          <Link key={option.href} className={className} href={option.href} aria-current={option.active ? "page" : undefined}>
            {content}
          </Link>
        ) : (
          <button key={option.label} type="button" className={className} onClick={option.onSelect} aria-pressed={option.active}>
            {content}
          </button>
        );
      })}
    </div>
  );
}
