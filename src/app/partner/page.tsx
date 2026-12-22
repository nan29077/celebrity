import { Brand } from "@/components/brand";
import Link from "next/link";
import { getCurrentUser } from "@/lib/auth";
import { PartnerApplyButton } from "./PartnerApplyButton";

export const metadata = { title: "파트너 라운지" };
export const dynamic = "force-dynamic";

/* ─── 라인형 아이콘 ─── */
function Ln({ size = 26, children }: { size?: number; children: React.ReactNode }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  );
}
function IcoCrown({ size = 26 }: { size?: number }) {
  return <Ln size={size}><path d="M2 20h20"/><path d="M5 20V8l7 3 5-7 5 7-7-3-3 15"/></Ln>;
}
function IcoUsers({ size = 26 }: { size?: number }) {
  return <Ln size={size}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></Ln>;
}
function IcoDollar({ size = 26 }: { size?: number }) {
  return <Ln size={size}><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></Ln>;
}
function IcoFilm({ size = 26 }: { size?: number }) {
  return <Ln size={size}><rect x="2" y="2" width="20" height="20" rx="2.18"/><line x1="7" y1="2" x2="7" y2="22"/><line x1="17" y1="2" x2="17" y2="22"/><line x1="2" y1="12" x2="22" y2="12"/><line x1="2" y1="7" x2="7" y2="7"/><line x1="2" y1="17" x2="7" y2="17"/><line x1="17" y1="17" x2="22" y2="17"/><line x1="17" y1="7" x2="22" y2="7"/></Ln>;
}
function IcoGlobe({ size = 26 }: { size?: number }) {
  return <Ln size={size}><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2c2.5 2.5 4 5.5 4 10s-1.5 7.5-4 10"/><path d="M12 2c-2.5 2.5-4 5.5-4 10s1.5 7.5 4 10"/></Ln>;
}
function IcoRocket({ size = 26 }: { size?: number }) {
  return <Ln size={size}><path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/></Ln>;
}
function IcoShield({ size = 26 }: { size?: number }) {
  return <Ln size={size}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></Ln>;
}
function IcoStar({ size = 26 }: { size?: number }) {
  return <Ln size={size}><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></Ln>;
}
function IcoCheck({ size = 18 }: { size?: number }) {
  return <Ln size={size}><polyline points="20 6 9 17 4 12"/></Ln>;
}
function IcoArrow({ size = 18 }: { size?: number }) {
  return <Ln size={size}><line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/></Ln>;
}

const BG = {
  hero: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=1920&q=85&fit=crop&auto=format",
  benefits: "https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=1920&q=85&fit=crop&auto=format",
  how: "https://images.unsplash.com/photo-1522202176988-66273c2fd55f?w=1920&q=85&fit=crop&auto=format",
  cta: "https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=1920&q=85&fit=crop&auto=format",
};

const BENEFITS = [
  {
    Icon: IcoCrown,
    title: "셀러브리티 파트너 전용 캠페인",
    desc: "일반 크리에이터보다 먼저 고단가 캠페인에 우선 배정됩니다. 안정적인 수익 파이프라인의 시작입니다.",
    color: "#ff638e",
  },
  {
    Icon: IcoUsers,
    title: "추천인 수당 200만원",
    desc: "셀러브리티 파트너를 소개하면 1인당 2,000,000원의 고정 수당이 즉시 지갑에 적립됩니다. 인원 제한 없음.",
    color: "#10b981",
  },
  {
    Icon: IcoFilm,
    title: "AI 영상 제작 전체 기능",
    desc: "크리에이터 대시보드의 영상 등록, 캠페인 참여, 배포 수익 등 모든 기능을 사용할 수 있습니다.",
    color: "#3b82f6",
  },
  {
    Icon: IcoDollar,
    title: "수익 파이프라인 3종 풀가동",
    desc: "AI 영상 납품 수익 + 숏폼 배포 수익 + 추천 수당. 세 가지 수익이 동시에 쌓이는 구조입니다.",
    color: "#8b5cf6",
  },
  {
    Icon: IcoGlobe,
    title: "글로벌 4개 플랫폼 배포",
    desc: "YouTube Shorts, Instagram Reels, TikTok, Facebook Reels에 동시 배포 참여 자격이 주어집니다.",
    color: "#ef4444",
  },
  {
    Icon: IcoShield,
    title: "셀러브리티 파트너 멤버십 마크",
    desc: "플랫폼 내 인증 마크로 광고주의 신뢰도를 높이고, 검증된 크리에이터로 활동할 수 있습니다.",
    color: "#ff638e",
  },
];

const STEPS = [
  { num: "1", title: "셀러브리티 파트너 신청", desc: "아래 버튼을 클릭해 셀러브리티 파트너 멤버십(3,000,000원)을 결제합니다.", color: "#ff638e" },
  { num: "2", title: "즉시 활성화", desc: "결제 완료 즉시 셀러브리티 파트너으로 승급되고 대시보드 접근 권한이 부여됩니다.", color: "#10b981" },
  { num: "3", title: "수익 활동 시작", desc: "AI 영상 납품, 숏폼 배포, 추천 수당 — 세 파이프라인을 모두 가동하세요.", color: "#3b82f6" },
  { num: "4", title: "추천인 수당 수령", desc: "셀러브리티 파트너를 추천하면 1인당 2,000,000원 수당이 내 지갑에 쌓입니다.", color: "#8b5cf6" },
];

const INCOME_ITEMS = [
  { act: "AI 영상 납품", val: "월 10~20편", earn: "50~160만원" },
  { act: "숏폼 배포",    val: "월 30~60건", earn: "40~120만원" },
  { act: "추천 수당",    val: "1인당",       earn: "200만원 고정" },
];

export default function PartnerPage() {
  const currentUser = getCurrentUser();
  const isLoggedIn = !!currentUser;
  const isCreator = currentUser?.role === "creator";
  const isPartner = !!(currentUser?.is_partner);

  return (
    <>
      {/* 헤더 */}
      <header
        className="fixed left-0 right-0 top-0 z-50 flex items-center justify-between px-4 py-3 md:px-12 md:py-4"
        style={{ background: "rgba(6,6,6,0.88)", backdropFilter: "blur(14px)", borderBottom: "1px solid rgba(255,255,255,0.05)" }}
      >
        <Link href="/" className="text-xl font-black tracking-tight">
          <Brand light />
        </Link>
        <nav className="hidden items-center gap-6 text-sm font-medium text-gray-400 md:flex">
          <Link href="/" className="transition-colors hover:text-white">홈</Link>
          <Link href="/signup" className="transition-colors hover:text-white">크리에이터 가입</Link>
        </nav>
        <div className="flex items-center gap-3">
          {isLoggedIn ? (
            <>
              <span className="hidden text-sm font-medium text-gray-300 md:block">{currentUser?.name}님</span>
              {isPartner ? (
                <Link href="/creator" className="inline-flex min-h-[44px] items-center rounded-full px-5 text-sm font-bold text-black" style={{ background: "#ff638e" }}>
                  내 대시보드
                </Link>
              ) : (
                <span className="inline-flex min-h-[44px] items-center rounded-full border px-4 text-xs font-bold" style={{ borderColor: "rgba(255,99,142,0.4)", color: "#ff638e" }}>
                  미결제 크리에이터
                </span>
              )}
            </>
          ) : (
            <>
              <Link href="/login" className="inline-flex min-h-[44px] items-center text-sm font-medium text-gray-400 transition-colors hover:text-white">로그인</Link>
              <Link href="/signup" className="inline-flex min-h-[44px] items-center rounded-full px-5 text-sm font-bold text-black" style={{ background: "#ff638e" }}>시작하기</Link>
            </>
          )}
        </div>
      </header>

      {/* ── 히어로 섹션 ── */}
      <section className="relative flex min-h-screen items-center overflow-hidden pt-16">
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: `url('${BG.hero}')`, backgroundSize: "cover", backgroundPosition: "center", zIndex: 0, pointerEvents: "none" }} />
        <div className="absolute inset-0 z-[1]" style={{ background: "linear-gradient(160deg, rgba(0,0,0,0.82) 0%, rgba(10,0,30,0.78) 100%)" }} />
        <div className="relative z-[2] w-full px-6 pb-28 pt-20 md:px-16">
          {/* 배지 */}
          <div className="mb-8 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-xs font-bold uppercase tracking-widest"
            style={{ borderColor: "rgba(255,99,142,0.3)", color: "#ff638e" }}>
            <IcoCrown size={13} />
            셀러브리티 파트너 · CELEBRITY PARTNER
          </div>

          <h1 className="text-[clamp(36px,9vw,110px)] font-black leading-[1.15] tracking-tight text-white">
            셀러브리티 파트너란?<br />
            <span style={{ color: "#ff638e" }}>크리에이터의</span><br />
            <span style={{ color: "#ff638e" }}>최상위 등급</span>
          </h1>

          <p className="mt-8 max-w-xl text-lg leading-relaxed" style={{ color: "rgba(255,255,255,0.65)" }}>
            셀러브리티 파트너는 셀러브리티 플랫폼의 공식 파트너 크리에이터입니다.<br />
            AI 영상 납품 · 숏폼 배포 · 추천 수당 — 세 가지 수익 파이프라인과<br />
            <strong className="text-white">1인당 200만원 추천 수당 시스템</strong>을 모두 사용할 수 있습니다.
          </p>

          {/* 핵심 수치 뱃지 */}
          <div className="mt-8 flex flex-wrap gap-3">
            {[
              { label: "1회 결제",         val: "3,000,000원" },
              { label: "추천 수당 (1인)",   val: "2,000,000원" },
              { label: "예상 월 수익",      val: "100~300만원+" },
            ].map((item) => (
              <div key={item.label} className="flex items-center gap-2 rounded-full px-4 py-2"
                style={{ background: "rgba(255,99,142,0.12)", border: "1px solid rgba(255,99,142,0.3)" }}>
                <span className="text-xs font-medium" style={{ color: "rgba(255,255,255,0.55)" }}>{item.label}</span>
                <span className="text-sm font-black" style={{ color: "#ff638e" }}>{item.val}</span>
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="mt-10 flex flex-wrap items-center gap-4">
            <PartnerApplyButton
              isLoggedIn={isLoggedIn}
              isCreator={!!isCreator}
              isPartner={isPartner}
            />
            <Link href="#benefits" className="text-sm font-medium transition-colors hover:text-white" style={{ color: "rgba(255,255,255,0.5)" }}>
              혜택 자세히 보기 ↓
            </Link>
          </div>
        </div>
      </section>

      {/* ── 혜택 섹션 ── */}
      <section id="benefits" className="relative overflow-hidden">
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: `url('${BG.benefits}')`, backgroundSize: "cover", backgroundPosition: "center", zIndex: 0, pointerEvents: "none" }} />
        <div className="absolute inset-0 z-[1]" style={{ background: "rgba(2,2,8,0.91)" }} />
        <div className="relative z-[2] mx-auto max-w-6xl px-6 py-24 md:px-16">
          <div className="mb-16 text-center">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em]" style={{ color: "rgba(255,255,255,0.35)" }}>Celebrity Partner Benefits</p>
            <h2 className="text-3xl font-black text-white md:text-6xl leading-[1.25]">
              셀러브리티 파트너 <span style={{ color: "#ff638e" }}>전용 혜택</span>
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-base" style={{ color: "rgba(255,255,255,0.5)" }}>
              1회 결제로 평생 유지되는 셀러브리티 파트너 자격. 이 모든 혜택이 즉시 활성화됩니다.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {BENEFITS.map(({ Icon, title, desc, color }) => (
              <div
                key={title}
                className="rounded-2xl p-6"
                style={{ background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)" }}
              >
                <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl" style={{ background: `${color}18`, border: `1px solid ${color}33` }}>
                  <Icon size={22} />
                </div>
                <h3 className="mb-2 font-black text-white">{title}</h3>
                <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>{desc}</p>
              </div>
            ))}
          </div>

          {/* 수익 예시 */}
          <div className="mt-16 rounded-2xl p-8" style={{ background: "rgba(255,99,142,0.08)", border: "1px solid rgba(255,99,142,0.2)" }}>
            <div className="mb-6 flex items-center gap-3">
              <IcoStar size={20} />
              <h3 className="text-xl font-black text-white">셀러브리티 파트너 월 수익 예시</h3>
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {INCOME_ITEMS.map((item) => (
                <div key={item.act} className="rounded-xl p-4" style={{ background: "rgba(0,0,0,0.3)" }}>
                  <div className="mb-1 text-xs font-bold uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.35)" }}>{item.act}</div>
                  <div className="text-sm text-white/70">{item.val}</div>
                  <div className="mt-1 text-lg font-black" style={{ color: "#ff638e" }}>{item.earn}</div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs" style={{ color: "rgba(255,255,255,0.35)" }}>
              * 활동량에 따라 수익이 달라집니다. 위 수치는 평균적인 활동 크리에이터 기준입니다.
            </p>
          </div>
        </div>
      </section>

      {/* ── 신청 안내 섹션 ── */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: `url('${BG.how}')`, backgroundSize: "cover", backgroundPosition: "center", zIndex: 0, pointerEvents: "none" }} />
        <div className="absolute inset-0 z-[1]" style={{ background: "rgba(0,0,0,0.88)" }} />
        <div className="relative z-[2] mx-auto max-w-6xl px-6 py-24 md:px-16">
          <div className="mb-16">
            <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em]" style={{ color: "rgba(255,255,255,0.35)" }}>How to Apply</p>
            <h2 className="text-3xl font-black text-white md:text-6xl leading-[1.25]">
              신청 방법 <span style={{ color: "#ff638e" }}>4단계</span>
            </h2>
            <p className="mt-4 max-w-lg text-base" style={{ color: "rgba(255,255,255,0.5)" }}>
              가입부터 수익 활동까지 — 빠르면 당일 시작 가능합니다.
            </p>
          </div>
          <div className="relative">
            <div className="absolute left-5 top-0 h-full w-px md:left-1/2" style={{ background: "rgba(255,255,255,0.06)" }} />
            <div className="space-y-10">
              {STEPS.map((step, i) => (
                <div key={step.num} className={`relative flex gap-8 ${i % 2 === 1 ? "md:flex-row-reverse" : "md:flex-row"}`}>
                  <div className="relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-black text-sm text-black" style={{ background: step.color }}>
                    {step.num}
                  </div>
                  <div className="flex-1 rounded-2xl p-6 md:max-w-[44%]" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
                    <h3 className="mb-2 font-black text-white">{step.title}</h3>
                    <p className="text-sm leading-relaxed" style={{ color: "rgba(255,255,255,0.5)" }}>{step.desc}</p>
                  </div>
                  <div className="hidden flex-1 md:block" />
                </div>
              ))}
            </div>
          </div>

          {/* 일반 크리에이터 vs 셀러브리티 파트너 비교 */}
          <div className="mt-20 grid gap-5 md:grid-cols-2">
            <div className="rounded-2xl p-8" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}>
              <p className="mb-4 text-xs font-black uppercase tracking-widest" style={{ color: "rgba(255,255,255,0.3)" }}>일반 크리에이터</p>
              <ul className="space-y-2.5 text-sm" style={{ color: "rgba(255,255,255,0.45)" }}>
                {[
                  "대시보드 접근 불가",
                  "캠페인 참여 불가",
                  "추천 수당 미지급",
                  "배포 수익 수취 불가",
                ].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span style={{ color: "rgba(255,255,255,0.2)" }}>✕</span> {t}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-2xl p-8" style={{ background: "rgba(255,99,142,0.08)", border: "1px solid rgba(255,99,142,0.25)" }}>
              <p className="mb-4 text-xs font-black uppercase tracking-widest" style={{ color: "#ff638e" }}>셀러브리티 파트너</p>
              <ul className="space-y-2.5 text-sm text-white">
                {[
                  "크리에이터 대시보드 전체 기능",
                  "고단가 캠페인 우선 배정",
                  "추천 1인당 200만원 수당",
                  "AI 영상 납품 + 배포 수익 풀 가동",
                ].map((t) => (
                  <li key={t} className="flex items-center gap-2">
                    <span style={{ color: "#ff638e" }}><IcoCheck size={15} /></span> {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* ── 하단 CTA ── */}
      <section className="relative overflow-hidden">
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, backgroundImage: `url('${BG.cta}')`, backgroundSize: "cover", backgroundPosition: "center", zIndex: 0, pointerEvents: "none" }} />
        <div className="absolute inset-0 z-[1]" style={{ background: "rgba(0,0,5,0.84)" }} />
        <div className="relative z-[2] mx-auto max-w-3xl px-6 py-28 text-center md:px-16">
          <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl" style={{ background: "rgba(255,99,142,0.15)", border: "1px solid rgba(255,99,142,0.3)" }}>
            <IcoRocket size={26} />
          </div>
          <h2 className="text-3xl font-black leading-[1.25] text-white md:text-6xl">
            지금 셀러브리티 파트너로<br />
            <span style={{ color: "#ff638e" }}>시작하세요</span>
          </h2>
          <p className="mx-auto mt-6 max-w-lg text-lg leading-relaxed" style={{ color: "rgba(255,255,255,0.6)" }}>
            3,000,000원 1회 결제로 평생 셀러브리티 파트너 자격 유지.<br />
            추천 1명만 성공해도 200만원 수당 — 투자 회수가 빠릅니다.
          </p>

          {/* 혜택 요약 */}
          <div className="mx-auto mb-10 mt-8 max-w-sm space-y-3 text-left">
            {[
              "결제 즉시 대시보드 활성화",
              "추천 수당 2,000,000원 (무제한)",
              "캠페인·AI 영상·배포 수익 전체 오픈",
              "셀러브리티 파트너 멤버십 마크 부여",
            ].map((item) => (
              <div key={item} className="flex items-center gap-3 text-sm" style={{ color: "rgba(255,255,255,0.75)" }}>
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full" style={{ background: "rgba(255,99,142,0.2)" }}>
                  <IcoArrow size={12} />
                </span>
                {item}
              </div>
            ))}
          </div>

          <PartnerApplyButton
            isLoggedIn={isLoggedIn}
            isCreator={!!isCreator}
            isPartner={isPartner}
          />

          <p className="mt-6 text-sm" style={{ color: "rgba(255,255,255,0.35)" }}>
            아직 크리에이터가 아닌가요?{" "}
            <Link href="/signup" className="font-bold underline" style={{ color: "rgba(255,255,255,0.6)" }}>
              가입하기 →
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
