"use client";
import { Brand } from "@/components/brand";

import { useState, useTransition } from "react";
import { updateShortsMarketFooterAction } from "@/lib/actions/footer-actions";
import type { ShortsMarketFooterSettings, ShortsMarketFooterSocialLink } from "@/lib/schema";

// ── 아이콘 ──────────────────────────────────────────────────────────────────
function BuildingIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
    </svg>
  );
}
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

  const inputClass = "w-full rounded-lg border border-white/15 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-accent-400/60 focus:outline-none focus:ring-1 focus:ring-accent-400/20";
  const labelClass = "block text-xs font-medium text-white/60 mb-1";

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-accent-400/15">
          <BuildingIcon />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">숏폼마켓 푸터 설정</h1>
          <p className="text-sm text-white/50">숏폼마켓 페이지 하단 푸터에 표시될 정보를 관리합니다.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* 회사 정보 */}
        <div className="rounded-xl border border-white/10 bg-white/5 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">회사 정보</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className={labelClass}>회사명</label>
              <input name="company_name" className={inputClass} defaultValue={initial.company_name} placeholder="(주)셀러브리티" />
            </div>
            <div>
              <label className={labelClass}>사업자번호</label>
              <input name="business_number" className={inputClass} defaultValue={initial.business_number} placeholder="000-00-00000" />
            </div>
            <div>
              <label className={labelClass}>대표자명</label>
              <input name="representative" className={inputClass} defaultValue={initial.representative} placeholder="홍길동" />
            </div>
            <div>
              <label className={labelClass}>문의전화</label>
              <input name="contact" className={inputClass} defaultValue={initial.contact} placeholder="000-0000-0000" />
            </div>
            <div>
              <label className={labelClass}>대표메일</label>
              <input name="email" type="email" className={inputClass} defaultValue={initial.email ?? ""} placeholder="hello@celebrity.test" />
            </div>
          </div>
          <div>
            <label className={labelClass}>주소</label>
            <input name="address" className={inputClass} defaultValue={initial.address} placeholder="사업장 주소" />
          </div>
          <div>
            <label className={labelClass}>저작권 문구</label>
            <input name="copyright" className={inputClass} defaultValue={initial.copyright} placeholder={`© ${new Date().getFullYear()} 셀러브리티. All rights reserved.`} />
          </div>
        </div>

        {/* 소셜 링크 */}
        <div className="rounded-xl border border-white/10 bg-white/5 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-white">소셜 링크</h2>
            <button
              type="button"
              onClick={addLink}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-xs font-medium text-white/60 transition hover:border-accent-400/40 hover:text-accent-400"
            >
              <PlusIcon /> 추가
            </button>
          </div>
          {socialLinks.length === 0 && (
            <p className="text-xs text-white/30">소셜 링크가 없습니다. 추가 버튼을 눌러 추가하세요.</p>
          )}
          {socialLinks.map((link, i) => (
            <div key={i} className="flex items-start gap-2">
              <div className="flex-1 grid grid-cols-3 gap-2">
                <input
                  className={inputClass}
                  placeholder="플랫폼 (instagram)"
                  value={link.platform}
                  onChange={(e) => updateLink(i, "platform", e.target.value)}
                />
                <input
                  className={inputClass}
                  placeholder="URL"
                  value={link.url}
                  onChange={(e) => updateLink(i, "url", e.target.value)}
                />
                <input
                  className={inputClass}
                  placeholder="표시 이름"
                  value={link.label}
                  onChange={(e) => updateLink(i, "label", e.target.value)}
                />
              </div>
              <button
                type="button"
                onClick={() => removeLink(i)}
                className="mt-2 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/10 text-white/30 transition hover:border-red-400/40 hover:text-red-400"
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
            className="inline-flex items-center gap-2 rounded-xl bg-accent-400 px-5 py-2.5 text-sm font-semibold text-black transition hover:bg-accent-500 disabled:opacity-60"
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
          {saved && <span className="text-xs text-green-400">숏폼마켓 푸터에 즉시 반영되었습니다.</span>}
        </div>
      </form>

      {/* 미리보기 */}
      <div className="rounded-xl border border-white/10 bg-[#050508] p-5">
        <p className="text-xs font-medium text-white/40 mb-4">현재 저장된 푸터 미리보기</p>
        <div className="text-xs space-y-1">
          <p className="text-base font-black">
            <Brand light />
          </p>
          <p className="text-white/35 mt-2">
            {initial.company_name} · 사업자번호 {initial.business_number} · 대표 {initial.representative}
          </p>
          <p className="text-white/35">{initial.address}</p>
          <p className="text-white/35">
            문의전화 {initial.contact}
            {initial.email ? ` · 대표메일 ${initial.email}` : ""}
          </p>
          <p className="mt-2 text-white/25">{initial.copyright}</p>
        </div>
      </div>
    </div>
  );
}
