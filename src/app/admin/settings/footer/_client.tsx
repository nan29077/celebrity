"use client";
import { PageHeader } from "@/components/ui";
import { Brand } from "@/components/brand";

import { useState, useTransition } from "react";
import { updateShortsMarketFooterAction } from "@/lib/actions/footer-actions";
import type { ShortsMarketFooterSettings, ShortsMarketFooterSocialLink } from "@/lib/schema";

// ── 아이콘 ──────────────────────────────────────────────────────────────────
function PlusIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
      <path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
    </svg>
  );
}
function CheckIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12"/>
    </svg>
  );
}

interface Props {
  initial: ShortsMarketFooterSettings;
}

export function FooterSettingsClient({ initial }: Props) {
  const [socialLinks, setSocialLinks] = useState<ShortsMarketFooterSocialLink[]>(initial.social_links);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  function addLink() {
    setSocialLinks((prev) => [...prev, { platform: "", url: "", label: "" }]);
  }
  function removeLink(i: number) {
    setSocialLinks((prev) => prev.filter((_, idx) => idx !== i));
  }
  function updateLink(i: number, field: keyof ShortsMarketFooterSocialLink, value: string) {
    setSocialLinks((prev) => prev.map((l, idx) => idx === i ? { ...l, [field]: value } : l));
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formEl = e.currentTarget;
    const fd = new FormData(formEl);
    socialLinks.forEach((link, i) => {
      fd.set(`platform_${i}`, link.platform);
      fd.set(`url_${i}`, link.url);
      fd.set(`label_${i}`, link.label);
    });
    startTransition(async () => {
      await updateShortsMarketFooterAction(fd);
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    });
  }

  const inputClass = "min-h-11 w-full rounded-xl border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 placeholder:text-gray-500 focus:border-accent-400/60 focus:outline-none focus:ring-1 focus:ring-accent-400/20";
  const labelClass = "mb-2 block text-sm font-semibold text-gray-600";

  return (
    <div className="space-y-6">
      <PageHeader title="숏폼 마켓 푸터 설정" description="숏폼 마켓 하단에 표시할 회사 정보와 소셜 링크를 관리합니다." />

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 회사 정보 */}
        <div className="ws-card rounded-2xl border border-gray-200 bg-white p-5 space-y-4">
          <h2 className="text-base font-bold text-gray-900">회사 정보</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass} htmlFor="company_name">회사명</label>
              <input id="company_name" name="company_name" className={inputClass} defaultValue={initial.company_name} placeholder="(주)셀러브리티" />
            </div>
            <div>
              <label className={labelClass} htmlFor="business_number">사업자번호</label>
              <input id="business_number" name="business_number" className={inputClass} defaultValue={initial.business_number} placeholder="000-00-00000" />
            </div>
            <div>
              <label className={labelClass} htmlFor="representative">대표자명</label>
              <input id="representative" name="representative" className={inputClass} defaultValue={initial.representative} placeholder="홍길동" />
            </div>
            <div>
              <label className={labelClass} htmlFor="contact">문의전화</label>
              <input id="contact" name="contact" type="tel" className={inputClass} defaultValue={initial.contact} placeholder="000-0000-0000" />
            </div>
            <div>
              <label className={labelClass} htmlFor="email">대표메일</label>
              <input id="email" name="email" type="email" className={inputClass} defaultValue={initial.email ?? ""} placeholder="hello@celebrity.test" />
            </div>
          </div>
          <div>
            <label className={labelClass} htmlFor="address">주소</label>
            <input id="address" name="address" className={inputClass} defaultValue={initial.address} placeholder="사업장 주소" />
          </div>
          <div>
            <label className={labelClass} htmlFor="copyright">저작권 문구</label>
            <input id="copyright" name="copyright" className={inputClass} defaultValue={initial.copyright} placeholder={`© ${new Date().getFullYear()} 셀러브리티. All rights reserved.`} />
          </div>
        </div>

        {/* 소셜 링크 */}
        <div className="ws-card rounded-2xl border border-gray-200 bg-white p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-gray-900">소셜 링크</h2>
            <button
              type="button"
              onClick={addLink}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-full border border-gray-200 px-3 py-1.5 text-xs font-medium text-gray-600 transition hover:border-accent-400/40 hover:text-accent-700"
            >
              <PlusIcon /> 추가
            </button>
          </div>
          {socialLinks.length === 0 && (
            <p className="text-xs text-gray-500">소셜 링크가 없습니다. 추가 버튼을 눌러 추가하세요.</p>
          )}
          {socialLinks.map((link, i) => (
            <div key={i} className="flex items-start gap-2 rounded-xl bg-gray-50 p-3 md:bg-transparent md:p-0">
              <div className="grid flex-1 gap-2 md:grid-cols-[1fr_1.5fr_1fr]">
                <input
                  className={inputClass}
                  aria-label={`소셜 링크 ${i + 1} 플랫폼`}
                  placeholder="플랫폼 (instagram)"
                  value={link.platform}
                  onChange={(e) => updateLink(i, "platform", e.target.value)}
                />
                <input
                  className={inputClass}
                  aria-label={`소셜 링크 ${i + 1} 주소`}
                  inputMode="url"
                  placeholder="URL"
                  value={link.url}
                  onChange={(e) => updateLink(i, "url", e.target.value)}
                />
                <input
                  className={inputClass}
                  aria-label={`소셜 링크 ${i + 1} 표시 이름`}
                  placeholder="표시 이름"
                  value={link.label}
                  onChange={(e) => updateLink(i, "label", e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => removeLink(i)}
                aria-label={`소셜 링크 ${i + 1} 삭제`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 text-gray-500 transition hover:border-red-400/40 hover:text-red-700"
              >
                <TrashIcon />
              </button>
            </div>
          ))}
        </div>

        {/* 저장 버튼 */}
        <div className="flex items-center gap-3">
          <button
            type="submit"
            disabled={pending}
            className="brand-primary inline-flex min-h-11 shrink-0 items-center gap-2 px-5 py-2.5 text-sm disabled:opacity-60"
          >
            {pending ? (
              <>
                <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                </svg>
                저장 중...
              </>
            ) : saved ? (
              <>
                <CheckIcon /> 저장됨
              </>
            ) : "저장"}
          </button>
          {saved && <span className="text-xs text-green-700">숏폼마켓 푸터에 즉시 반영되었습니다.</span>}
        </div>
      </form>

      {/* 미리보기 */}
      <div className="ws-card rounded-2xl border border-gray-200 bg-white p-5">
        <p className="text-xs font-medium text-gray-500 mb-4">현재 저장된 푸터 미리보기</p>
        <div className="text-xs space-y-1">
          <p className="text-base font-black">
            <Brand />
          </p>
          <p className="text-gray-500 mt-2">
            {initial.company_name} · 사업자번호 {initial.business_number} · 대표 {initial.representative}
          </p>
          <p className="text-gray-500">{initial.address}</p>
          <p className="text-gray-500">
            문의전화 {initial.contact}
            {initial.email ? ` · 대표메일 ${initial.email}` : ""}
          </p>
          <p className="mt-2 text-gray-500">{initial.copyright}</p>
        </div>
      </div>
    </div>
  );
}
