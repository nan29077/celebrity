"use client";

import { useState } from "react";
import { startPartnerPaymentAction } from "@/lib/actions/partner-actions";

function IconX({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
    </svg>
  );
}
function IconShield({ size = 22, style }: { size?: number; style?: React.CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}
function IconCheck({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="20 6 9 17 4 12" />
    </svg>
  );
}

interface Props {
  isLoggedIn: boolean;
  isCreator: boolean;
  isPartner: boolean;
}

export function PartnerApplyButton({ isLoggedIn, isCreator, isPartner }: Props) {
  const [open, setOpen] = useState(false);

  if (isPartner) {
    return (
      <a href="/creator" className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-base font-black text-black transition-all hover:scale-105 active:scale-95" style={{ background: "#ff638e" }}>
        대시보드로 이동 →
      </a>
    );
  }

  if (!isLoggedIn) {
    return (
      <a href="/login" className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-base font-black text-black transition-all hover:scale-105 active:scale-95" style={{ background: "#ff638e" }}>
        로그인 후 신청하기 →
      </a>
    );
  }

  if (!isCreator) {
    return (
      <a href="/signup" className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-base font-black text-black transition-all hover:scale-105 active:scale-95" style={{ background: "#ff638e" }}>
        크리에이터로 가입하기 →
      </a>
    );
  }

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 rounded-full px-8 py-4 text-base font-black text-black transition-all hover:scale-105 active:scale-95"
        style={{ background: "#ff638e" }}
      >
        셀러브리티 파트너 신청하기 →
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div
            className="relative w-full max-w-sm rounded-2xl p-6"
            style={{ background: "#161616", border: "1px solid rgba(255,255,255,0.12)" }}
          >
            {/* 닫기 버튼 */}
            <button
              onClick={() => setOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 transition-colors"
              style={{ color: "rgba(255,255,255,0.4)" }}
              onMouseOver={(e) => (e.currentTarget.style.color = "white")}
              onMouseOut={(e) => (e.currentTarget.style.color = "rgba(255,255,255,0.4)")}
            >
              <IconX size={18} />
            </button>

            {/* 헤더 */}
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl" style={{ background: "rgba(255,99,142,0.15)" }}>
                <IconShield size={20} style={{ color: "#ff638e" } as React.CSSProperties} />
              </div>
              <div>
                <div className="font-black text-white">셀러브리티 파트너 신청</div>
                <div className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>1회 결제로 평생 자격 유지</div>
              </div>
            </div>

            {/* 상품 정보 */}
            <div className="mb-4 rounded-xl p-4" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <div className="mb-1 text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>상품명</div>
              <div className="font-black text-white">셀러브리티 파트너 멤버십</div>
            </div>

            <div className="mb-5 rounded-xl p-4" style={{ background: "rgba(255,99,142,0.08)", border: "1px solid rgba(255,99,142,0.25)" }}>
              <div className="mb-1 text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,99,142,0.6)" }}>결제 금액</div>
              <div className="text-3xl font-black" style={{ color: "#ff638e" }}>3,000,000원</div>
              <div className="mt-1 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>부가세 포함 · 1회 결제</div>
            </div>

            {/* 포함 혜택 */}
            <ul className="mb-5 space-y-2">
              {[
                "크리에이터 대시보드 전체 기능",
                "셀러브리티 파트너 전용 캠페인 우선 배정",
                "추천인 수당 2,000,000원 즉시 적립",
                "셀러브리티 파트너 멤버십 마크",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2 text-sm" style={{ color: "rgba(255,255,255,0.7)" }}>
                  <span style={{ color: "#ff638e" }}><IconCheck size={15} /></span>
                  {item}
                </li>
              ))}
            </ul>

            {/* 결제 버튼 */}
            <form action={startPartnerPaymentAction}>
              <button
                type="submit"
                className="w-full rounded-xl py-3.5 text-sm font-black text-black transition-all hover:opacity-90 active:scale-95"
                style={{ background: "#ff638e" }}
              >
                결제하기
              </button>
            </form>

            <p className="mt-3 text-center text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
              데모 환경: 실제 금액이 청구되지 않습니다
            </p>
          </div>
        </div>
      )}
    </>
  );
}
