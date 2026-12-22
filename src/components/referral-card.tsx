"use client";

import { useState, useEffect } from "react";
import { IconLink, IconCheckCircle, IconUsers, IconDollarSign } from "@/components/icons";

interface ReferralCardProps {
  referralCode: string;
  referredCount: number;
  referralEarnings: number;
}

export function ReferralCard({ referralCode, referredCount, referralEarnings }: ReferralCardProps) {
  const [copied, setCopied] = useState(false);
  const [referralUrl, setReferralUrl] = useState(`/signup?ref=${referralCode}`);

  useEffect(() => {
    setReferralUrl(`${window.location.origin}/signup?ref=${referralCode}`);
  }, [referralCode]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(referralUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const el = document.createElement("textarea");
      el.value = referralUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="rounded-2xl border border-white/10 bg-[#1d1924] p-5">
      {/* 헤더 */}
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "rgba(255,99,142,0.15)" }}>
          <IconUsers size={17} style={{ color: "#ff638e" }} />
        </div>
        <div>
          <div className="font-black text-white">추천인 제도</div>
          <div className="text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>셀러브리티 파트너 신규 가입 시 200만원 수당 지급</div>
        </div>
      </div>

      {/* 수당 배너 */}
      <div className="mb-4 rounded-xl px-4 py-3" style={{ background: "rgba(255,99,142,0.10)", border: "1px solid rgba(255,99,142,0.25)" }}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.45)" }}>1인 추천 수당</span>
          <span className="text-lg font-black" style={{ color: "#ff638e" }}>₩2,000,000</span>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="text-2xl font-extrabold text-white">{referredCount}</div>
          <div className="mt-0.5 text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>추천 가입</div>
        </div>
        <div className="rounded-xl p-3 text-center" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.08)" }}>
          <div className="flex items-center justify-center gap-0.5 text-2xl font-extrabold" style={{ color: "#ff638e" }}>
            <IconDollarSign size={18} />
            {referralEarnings.toLocaleString()}
          </div>
          <div className="mt-0.5 text-xs" style={{ color: "rgba(255,255,255,0.4)" }}>누적 수당 (원)</div>
        </div>
      </div>

      {/* 추천 코드 */}
      <div className="mb-3">
        <div className="mb-1.5 text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>내 추천 코드</div>
        <div className="flex items-center rounded-xl px-4 py-2.5" style={{ background: "rgba(255,255,255,0.06)", border: "1px solid rgba(255,255,255,0.1)" }}>
          <span className="flex-1 font-mono text-lg font-black tracking-widest" style={{ color: "#ff638e" }}>
            {referralCode}
          </span>
        </div>
      </div>

      {/* 추천 링크 + 복사 */}
      <div className="mb-1.5 text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>추천 링크</div>
      <div className="flex gap-2">
        <div className="flex flex-1 items-center overflow-hidden rounded-xl px-3 py-2.5" style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}>
          <IconLink size={13} className="mr-2 shrink-0" style={{ color: "rgba(255,255,255,0.3)" }} />
          <span className="truncate text-sm" style={{ color: "rgba(255,255,255,0.55)" }}>{referralUrl}</span>
        </div>
        <button
          onClick={handleCopy}
          className="flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold transition-all"
          style={copied
            ? { background: "rgba(16,185,129,0.2)", border: "1px solid rgba(16,185,129,0.4)", color: "#10b981" }
            : { background: "rgba(255,99,142,0.15)", border: "1px solid rgba(255,99,142,0.35)", color: "#ff638e" }
          }
        >
          {copied ? (
            <>
              <IconCheckCircle size={15} />
              복사됨
            </>
          ) : (
            <>
              <IconLink size={15} />
              복사
            </>
          )}
        </button>
      </div>

      <p className="mt-3 text-xs" style={{ color: "rgba(255,255,255,0.3)" }}>
        이 링크로 셀러브리티 파트너에 가입한 크리에이터는 당신의 추천 후배로 등록됩니다.
      </p>
    </div>
  );
}
