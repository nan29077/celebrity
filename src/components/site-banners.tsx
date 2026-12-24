import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { BRAND_GRADIENT, siteBanners } from "@/lib/site-content";
import type { AppSettings } from "@/lib/schema";

/** 최고관리자가 사이트 관리에서 켠 배너와 공개하기로 한 통계 */
export function SiteBanners({ settings }: { settings: AppSettings }) {
  const banners = siteBanners(settings).filter((b) => b.is_active);
  const stats = settings.site_stats_public ? (settings.site_revenue_stats ?? []).filter((s) => s.value.trim()) : [];
  if (!banners.length && !stats.length) return null;
  return (
    <section aria-label="크레비오 소식" className="mx-auto w-full max-w-[1200px] space-y-4 px-4 py-6 sm:px-6">
      {banners.map((b) => (
        <div key={b.id} className="flex flex-col gap-4 rounded-3xl p-6 text-white sm:flex-row sm:items-center sm:justify-between sm:p-8"
          style={{ background: b.gradient.startsWith("linear-gradient(") ? b.gradient : BRAND_GRADIENT }}>
          <div>
            <h2 className="break-keep text-xl font-extrabold sm:text-2xl">{b.title}</h2>
            {b.subtitle && <p className="mt-1 break-keep text-sm sm:text-base">{b.subtitle}</p>}
          </div>
          {b.cta_label && b.cta_href && (
            <Link href={b.cta_href} className="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-white px-5 text-sm font-bold text-gray-900">
              {b.cta_label}<ArrowRight size={16} />
            </Link>
          )}
        </div>
      ))}
      {stats.length > 0 && (
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {stats.map((s) => (
            <div key={s.key} className="rounded-2xl border border-gray-200 bg-white p-5">
              <dt className="text-sm text-gray-600">{s.label}</dt>
              <dd className="mt-1 text-xl font-extrabold text-gray-900 sm:text-2xl">{s.value}{s.suffix}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  );
}
