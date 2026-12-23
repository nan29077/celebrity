"use client";

import { useState, useEffect } from "react";
import { wonText } from "@/lib/partner";
import { IconLink, IconCheckCircle, IconUsers, IconDollarSign } from "@/components/icons";

interface ReferralCardProps {
  /** 파트너 1명당 추천 수당 */
  reward: number;
  referralCode: string;
  referredCount: number;
  referralEarnings: number;
}

export function ReferralCard({ reward, referralCode, referredCount, referralEarnings }: ReferralCardProps) {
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
    <div className="rounded-2xl border border-gray-200 bg-white p-5">
      {/* 헤더 */}
      <div className="mb-5 flex items-center gap-3">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl" style={{ background: "rgba(255,99,142,0.15)" }}>
          <IconUsers size={17} style={{ color: "#dc265c" }} />
        </div>
        <div>
          <div className="font-black text-gray-900">추천인 제도</div>
          <div className="text-xs" style={{ color: "#6c6574" }}>크레비오 파트너 신규 가입 시 {wonText(reward)} 수당 적립</div>
        </div>
      </div>

      {/* 수당 배너 */}
      <div className="mb-4 rounded-xl px-4 py-3" style={{ background: "rgba(255,99,142,0.10)", border: "1px solid rgba(255,99,142,0.25)" }}>
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-widest" style={{ color: "#6c6574" }}>1인 추천 수당</span>
          <span className="text-lg font-black" style={{ color: "#dc265c" }}>{reward.toLocaleString("ko-KR")}원</span>
        </div>
      </div>

      {/* Stats */}
      <div className="mb-4 grid grid-cols-2 gap-3">
        <div className="rounded-xl p-3 text-center" style={{ background: "#f4f2f6", border: "1px solid #f4f2f6" }}>
          <div className="text-base font-extrabold sm:text-2xl text-gray-900">{referredCount}</div>
          <div className="mt-0.5 text-xs" style={{ color: "#6c6574" }}>추천 가입</div>
        </div>
        <div className="rounded-xl p-3 text-center" style={{ background: "#f4f2f6", border: "1px solid #f4f2f6" }}>
          <div className="flex items-center justify-center gap-0.5 text-base font-extrabold sm:text-2xl" style={{ color: "#dc265c" }}>
            <IconDollarSign size={18} className="hidden sm:block" />
            {referralEarnings.toLocaleString()}
          </div>
          <div className="mt-0.5 text-xs" style={{ color: "#6c6574" }}>누적 수당 (원)</div>
        </div>
      </div>

      {/* 추천 코드 */}
      <div className="mb-3">
        <div className="mb-1.5 text-xs font-bold uppercase tracking-widest" style={{ color: "#6c6574" }}>내 추천 코드</div>
        <div className="flex items-center rounded-xl px-4 py-2.5" style={{ background: "#f4f2f6", border: "1px solid #f4f2f6" }}>
          <span className="flex-1 font-mono text-lg font-black tracking-widest" style={{ color: "#dc265c" }}>
            {referralCode}
          </span>
        </div>
      </div>

      {/* 추천 링크 + 복사 */}
      <div className="mb-1.5 text-xs font-bold uppercase tracking-widest" style={{ color: "#6c6574" }}>추천 링크</div>
      <div className="flex gap-2">
        <div className="flex flex-1 items-center overflow-hidden rounded-xl px-3 py-2.5" style={{ background: "#f4f2f6", border: "1px solid #f4f2f6" }}>
          <IconLink size={13} className="mr-2 shrink-0" style={{ color: "#6c6574" }} />
          <span className="truncate text-sm" style={{ color: "#6c6574" }}>{referralUrl}</span>
        </div>
        <button
          onClick={handleCopy}
          className="flex shrink-0 items-center gap-1.5 rounded-xl px-4 py-2.5 text-sm font-bold transition-all"
          style={copied
            ? { background: "rgba(16,185,129,0.2)", border: "1px solid rgba(16,185,129,0.4)", color: "#10b981" }
            : { background: "rgba(255,99,142,0.15)", border: "1px solid rgba(255,99,142,0.35)", color: "#dc265c" }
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

      <p className="mt-3 text-xs" style={{ color: "#6c6574" }}>
        이 링크로 크레비오 파트너에 가입한 크리에이터는 당신의 추천 후배로 등록됩니다.
      </p>
    </div>
  );
}
