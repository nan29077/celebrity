"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createCustomRequestAction } from "@/lib/actions/custom-request-actions";

// ─── 타입 ────────────────────────────────────────────────────────────────────
interface WizardData {
  // Step 1
  brandName: string;
  industry: string;
  websiteUrl: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  // Step 2
  title: string;
  purpose: string[];
  platforms: string[];
  category: string;
  videoLength: string;
  videoRatio: string;
  deadline: string;
  // Step 3
  videoStyle: string[];
  tone: string[];
  mustInclude: string;
  mustExclude: string;
  referenceUrls: [string, string, string];
  // Step 4
  creatorSize: string;
  creatorGender: string;
  creatorAge: string;
  deliveryCount: string;
  license: string;
  exclusiveRights: boolean;
  budgetRange: string;
  budgetAmount: string;
  // Step 5
  publicDescription: string;
  detailDescription: string;
}

const INITIAL: WizardData = {
  brandName: "", industry: "", websiteUrl: "", contactName: "", contactEmail: "", contactPhone: "",
  title: "", purpose: [], platforms: [], category: "", videoLength: "", videoRatio: "", deadline: "",
  videoStyle: [], tone: [], mustInclude: "", mustExclude: "", referenceUrls: ["", "", ""],
  creatorSize: "", creatorGender: "", creatorAge: "", deliveryCount: "1",
  license: "", exclusiveRights: false, budgetRange: "", budgetAmount: "",
  publicDescription: "", detailDescription: "",
};

// ─── 작은 헬퍼 컴포넌트 ─────────────────────────────────────────────────────
function ChipToggle({
  label, selected, onClick,
}: { label: string; selected: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm font-medium transition ${
        selected
          ? "border-accent-400 bg-accent-50 text-accent-600"
          : "border-gray-200 bg-white text-gray-600 hover:border-accent-300"
      }`}
    >
      {label}
    </button>
  );
}

function Field({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-sm font-semibold text-gray-800 mb-2">
        {label}{required && <span className="ml-1 text-accent-500">*</span>}
      </label>
      {children}
    </div>
  );
}

function TextInput({ value, onChange, placeholder, type = "text" }: {
  value: string; onChange: (v: string) => void; placeholder?: string; type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-500 focus:border-accent-400 focus:outline-none"
    />
  );
}

// ─── 단계 컴포넌트들 ─────────────────────────────────────────────────────────
function Step1({ data, setData }: { data: WizardData; setData: (d: WizardData) => void }) {
  const set = (k: keyof WizardData) => (v: string) => setData({ ...data, [k]: v });
  const industries = ["식품/음료", "뷰티/화장품", "패션/의류", "스포츠/레저", "테크/IT", "반려동물", "교육", "금융", "건강/의료", "여행", "기타"];
  return (
    <div className="space-y-5">
      <Field label="브랜드명" required>
        <TextInput value={data.brandName} onChange={set("brandName")} placeholder="브랜드 또는 회사명" />
      </Field>
      <Field label="업종" required>
        <div className="flex flex-wrap gap-2">
          {industries.map((ind) => (
            <ChipToggle key={ind} label={ind} selected={data.industry === ind}
              onClick={() => setData({ ...data, industry: data.industry === ind ? "" : ind })} />
          ))}
        </div>
      </Field>
      <Field label="웹사이트 URL">
        <TextInput value={data.websiteUrl} onChange={set("websiteUrl")} placeholder="https://example.com" type="url" />
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="담당자 이름" required>
          <TextInput value={data.contactName} onChange={set("contactName")} placeholder="홍길동" />
        </Field>
        <Field label="연락처">
          <TextInput value={data.contactPhone} onChange={set("contactPhone")} placeholder="010-0000-0000" type="tel" />
        </Field>
      </div>
      <Field label="담당자 이메일" required>
        <TextInput value={data.contactEmail} onChange={set("contactEmail")} placeholder="name@example.com" type="email" />
      </Field>
    </div>
  );
}

function Step2({ data, setData }: { data: WizardData; setData: (d: WizardData) => void }) {
  const set = (k: keyof WizardData) => (v: string) => setData({ ...data, [k]: v });
  const toggle = (k: "purpose" | "platforms") => (v: string) => {
    const arr = data[k] as string[];
    setData({ ...data, [k]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] });
  };
  const PURPOSES = ["브랜드 인지도", "신제품 출시", "프로모션/이벤트", "SNS 바이럴", "교육/정보", "리뷰/언박싱"];
  const PLATFORMS = ["TikTok", "Instagram", "YouTube", "Facebook"];
  const CATEGORIES = ["일반/범용", "스포츠", "푸드", "뷰티", "여행", "테크", "교육", "기타"];
  const LENGTHS = ["15초 이하", "30초", "60초", "90초 이상"];
  const RATIOS = ["9:16 세로", "16:9 가로", "1:1 정방형"];

  return (
    <div className="space-y-5">
      <Field label="의뢰 제목" required>
        <TextInput value={data.title} onChange={set("title")} placeholder="ex) 여름 신제품 틱톡 바이럴 영상 제작" />
      </Field>
      <Field label="영상 목적" required>
        <div className="flex flex-wrap gap-2">
          {PURPOSES.map((p) => (
            <ChipToggle key={p} label={p} selected={data.purpose.includes(p)} onClick={() => toggle("purpose")(p)} />
          ))}
        </div>
      </Field>
      <Field label="배포 플랫폼" required>
        <div className="flex flex-wrap gap-2">
          {PLATFORMS.map((p) => (
            <ChipToggle key={p} label={p} selected={data.platforms.includes(p)} onClick={() => toggle("platforms")(p)} />
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="카테고리" required>
          <select
            value={data.category}
            onChange={(e) => setData({ ...data, category: e.target.value })}
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 focus:border-accent-400 focus:outline-none"
          >
            <option value="">선택</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="납기일" required>
          <TextInput value={data.deadline} onChange={set("deadline")} type="date" />
        </Field>
      </div>
      <Field label="영상 길이" required>
        <div className="flex flex-wrap gap-2">
          {LENGTHS.map((l) => (
            <ChipToggle key={l} label={l} selected={data.videoLength === l}
              onClick={() => setData({ ...data, videoLength: data.videoLength === l ? "" : l })} />
          ))}
        </div>
      </Field>
      <Field label="영상 비율" required>
        <div className="flex flex-wrap gap-2">
          {RATIOS.map((r) => (
            <ChipToggle key={r} label={r} selected={data.videoRatio === r}
              onClick={() => setData({ ...data, videoRatio: data.videoRatio === r ? "" : r })} />
          ))}
        </div>
      </Field>
    </div>
  );
}

function Step3({ data, setData }: { data: WizardData; setData: (d: WizardData) => void }) {
  const set = (k: keyof WizardData) => (v: string) => setData({ ...data, [k]: v });
  const toggle = (k: "videoStyle" | "tone") => (v: string) => {
    const arr = data[k] as string[];
    setData({ ...data, [k]: arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v] });
  };
  const STYLES = ["바이럴/재미", "정보 전달", "감성/스토리", "솔직 리뷰", "챌린지", "튜토리얼"];
  const TONES  = ["밝고 경쾌한", "진지한", "유머러스", "신뢰감 있는", "트렌디한", "차분한"];

  return (
    <div className="space-y-5">
      <Field label="영상 스타일" required>
        <div className="flex flex-wrap gap-2">
          {STYLES.map((s) => (
            <ChipToggle key={s} label={s} selected={data.videoStyle.includes(s)} onClick={() => toggle("videoStyle")(s)} />
          ))}
        </div>
      </Field>
      <Field label="톤 & 무드" required>
        <div className="flex flex-wrap gap-2">
          {TONES.map((t) => (
            <ChipToggle key={t} label={t} selected={data.tone.includes(t)} onClick={() => toggle("tone")(t)} />
          ))}
        </div>
      </Field>
      <Field label="반드시 포함할 내용">
        <textarea
          value={data.mustInclude}
          onChange={(e) => setData({ ...data, mustInclude: e.target.value })}
          rows={3}
          placeholder="제품명, 특정 기능, 필수 문구 등"
          className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-500 focus:border-accent-400 focus:outline-none resize-none"
        />
      </Field>
      <Field label="포함하지 말아야 할 내용">
        <textarea
          value={data.mustExclude}
          onChange={(e) => setData({ ...data, mustExclude: e.target.value })}
          rows={3}
          placeholder="경쟁 브랜드, 특정 표현, 금지 소재 등"
          className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-500 focus:border-accent-400 focus:outline-none resize-none"
        />
      </Field>
      <Field label="참고 URL (최대 3개)">
        <div className="space-y-2">
          {data.referenceUrls.map((url, i) => (
            <input
              key={i}
              type="url"
              value={url}
              onChange={(e) => {
                const refs = [...data.referenceUrls] as [string, string, string];
                refs[i] = e.target.value;
                setData({ ...data, referenceUrls: refs });
              }}
              placeholder={`참고 영상/URL ${i + 1}`}
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-500 focus:border-accent-400 focus:outline-none"
            />
          ))}
        </div>
      </Field>
      <Field label="파일 첨부">
        <div className="rounded-xl border border-dashed border-gray-300 bg-gray-50 py-8 text-center">
          <svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" className="mx-auto mb-2 text-gray-500">
            <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
          </svg>
          <p className="text-xs text-gray-500">브랜드 로고, 제품 이미지 등 참고 파일 업로드</p>
          <p className="text-xs text-gray-500 mt-1">파일 업로드는 서비스 오픈 후 지원 예정</p>
        </div>
      </Field>
    </div>
  );
}

function Step4({ data, setData }: { data: WizardData; setData: (d: WizardData) => void }) {
  const SIZES   = ["나노 (1천~1만)", "마이크로 (1만~10만)", "미드 (10만~100만)", "매크로 (100만+)"];
  const GENDERS = ["전체", "여성", "남성"];
  const AGES    = ["10대", "20대", "30대", "40대+", "전체"];
  const COUNTS  = ["1", "2", "3", "5", "10", "20"];
  const LICENSES = ["6개월", "1년", "영구"];
  const BUDGETS  = ["~50만원", "50~100만원", "100~200만원", "200~500만원", "500만원+", "직접입력"];

  return (
    <div className="space-y-5">
      <Field label="크리에이터 규모 선호">
        <div className="flex flex-wrap gap-2">
          {SIZES.map((s) => (
            <ChipToggle key={s} label={s} selected={data.creatorSize === s}
              onClick={() => setData({ ...data, creatorSize: data.creatorSize === s ? "" : s })} />
          ))}
        </div>
      </Field>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="성별">
          <div className="flex gap-2">
            {GENDERS.map((g) => (
              <ChipToggle key={g} label={g} selected={data.creatorGender === g}
                onClick={() => setData({ ...data, creatorGender: data.creatorGender === g ? "" : g })} />
            ))}
          </div>
        </Field>
        <Field label="연령대">
          <div className="flex flex-wrap gap-2">
            {AGES.map((a) => (
              <ChipToggle key={a} label={a} selected={data.creatorAge === a}
                onClick={() => setData({ ...data, creatorAge: data.creatorAge === a ? "" : a })} />
            ))}
          </div>
        </Field>
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="납품 수량" required>
          <select
            value={data.deliveryCount}
            onChange={(e) => setData({ ...data, deliveryCount: e.target.value })}
            className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 focus:border-accent-400 focus:outline-none"
          >
            {COUNTS.map((c) => <option key={c} value={c}>{c}개</option>)}
          </select>
        </Field>
        <Field label="저작권 라이선스" required>
          <div className="flex gap-2">
            {LICENSES.map((l) => (
              <ChipToggle key={l} label={l} selected={data.license === l}
                onClick={() => setData({ ...data, license: data.license === l ? "" : l })} />
            ))}
          </div>
        </Field>
      </div>
      <label className="flex items-center gap-2 cursor-pointer">
        <input
          type="checkbox"
          checked={data.exclusiveRights}
          onChange={(e) => setData({ ...data, exclusiveRights: e.target.checked })}
          className="h-4 w-4 rounded border-gray-300 accent-accent-400"
        />
        <span className="text-sm text-gray-700">독점 사용권 요청 (추가 비용 발생 가능)</span>
      </label>
      <Field label="예산 범위" required>
        <div className="flex flex-wrap gap-2">
          {BUDGETS.map((b) => (
            <ChipToggle key={b} label={b} selected={data.budgetRange === b}
              onClick={() => setData({ ...data, budgetRange: data.budgetRange === b ? "" : b })} />
          ))}
        </div>
        {data.budgetRange === "직접입력" && (
          <div className="mt-2 flex items-center gap-2">
            <input
              type="number"
              value={data.budgetAmount}
              onChange={(e) => setData({ ...data, budgetAmount: e.target.value })}
              placeholder="예산 금액 입력"
              className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 focus:border-accent-400 focus:outline-none"
            />
            <span className="text-sm text-gray-500 shrink-0">원</span>
          </div>
        )}
      </Field>
    </div>
  );
}

function SummaryRow({ label, value }: { label: string; value: string | undefined }) {
  if (!value) return null;
  return (
    <div className="flex gap-3 py-2 border-b border-gray-100 last:border-0">
      <span className="w-28 shrink-0 text-xs text-gray-500">{label}</span>
      <span className="text-xs text-gray-800">{value}</span>
    </div>
  );
}

function Step5({ data, setData, terms, setTerms }: {
  data: WizardData;
  setData: (d: WizardData) => void;
  terms: { privacy: boolean; service: boolean };
  setTerms: (t: { privacy: boolean; service: boolean }) => void;
}) {
  return (
    <div className="space-y-5">
      {/* 요약 */}
      <div className="rounded-2xl bg-gray-50 border border-gray-100 p-4">
        <h3 className="text-sm font-bold text-gray-800 mb-3">의뢰 내용 요약</h3>
        <div>
          <SummaryRow label="브랜드" value={data.brandName} />
          <SummaryRow label="업종" value={data.industry} />
          <SummaryRow label="의뢰 제목" value={data.title} />
          <SummaryRow label="플랫폼" value={data.platforms.join(", ")} />
          <SummaryRow label="영상 길이" value={data.videoLength} />
          <SummaryRow label="납기일" value={data.deadline} />
          <SummaryRow label="스타일" value={data.videoStyle.join(", ")} />
          <SummaryRow label="크리에이터" value={`${data.creatorSize} · ${data.creatorGender}`} />
          <SummaryRow label="예산" value={
            data.budgetRange === "직접입력" && data.budgetAmount
              ? `${Number(data.budgetAmount).toLocaleString()}원`
              : data.budgetRange
          } />
        </div>
      </div>

      <Field label="공개 의뢰 설명" required>
        <textarea
          value={data.publicDescription}
          onChange={(e) => setData({ ...data, publicDescription: e.target.value })}
          rows={3}
          placeholder="크리에이터에게 공개될 간단한 의뢰 설명 (100자 내외)"
          className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-500 focus:border-accent-400 focus:outline-none resize-none"
        />
      </Field>
      <Field label="상세 의뢰 설명">
        <textarea
          value={data.detailDescription}
          onChange={(e) => setData({ ...data, detailDescription: e.target.value })}
          rows={4}
          placeholder="선발된 크리에이터만 볼 수 있는 상세 가이드 (선택)"
          className="w-full rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-800 placeholder:text-gray-500 focus:border-accent-400 focus:outline-none resize-none"
        />
      </Field>

      {/* 약관 동의 */}
      <div className="rounded-2xl border border-gray-100 bg-white p-4 space-y-3">
        <h3 className="text-sm font-bold text-gray-800">약관 동의</h3>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={terms.privacy} onChange={(e) => setTerms({ ...terms, privacy: e.target.checked })}
            className="h-4 w-4 rounded border-gray-300 accent-accent-400" />
          <span className="text-sm text-gray-700">개인정보 처리방침 동의 <span className="text-accent-500">*</span></span>
        </label>
        <label className="flex items-center gap-2 cursor-pointer">
          <input type="checkbox" checked={terms.service} onChange={(e) => setTerms({ ...terms, service: e.target.checked })}
            className="h-4 w-4 rounded border-gray-300 accent-accent-400" />
          <span className="text-sm text-gray-700">서비스 이용약관 동의 <span className="text-accent-500">*</span></span>
        </label>
      </div>
    </div>
  );
}

// ─── 메인 위자드 ─────────────────────────────────────────────────────────────
const STEPS = [
  { num: 1, label: "브랜드 정보" },
  { num: 2, label: "영상 사양" },
  { num: 3, label: "크리에이티브" },
  { num: 4, label: "예산·크리에이터" },
  { num: 5, label: "최종 확인" },
];

function validate(step: number, data: WizardData): string | null {
  if (step === 1) {
    if (!data.brandName.trim()) return "브랜드명을 입력하세요.";
    if (!data.industry) return "업종을 선택하세요.";
    if (!data.contactName.trim()) return "담당자 이름을 입력하세요.";
    if (!data.contactEmail.trim()) return "담당자 이메일을 입력하세요.";
  }
  if (step === 2) {
    if (!data.title.trim()) return "의뢰 제목을 입력하세요.";
    if (data.purpose.length === 0) return "영상 목적을 하나 이상 선택하세요.";
    if (data.platforms.length === 0) return "배포 플랫폼을 선택하세요.";
    if (!data.category) return "카테고리를 선택하세요.";
    if (!data.videoLength) return "영상 길이를 선택하세요.";
    if (!data.videoRatio) return "영상 비율을 선택하세요.";
    if (!data.deadline) return "납기일을 선택하세요.";
  }
  if (step === 3) {
    if (data.videoStyle.length === 0) return "영상 스타일을 하나 이상 선택하세요.";
    if (data.tone.length === 0) return "톤 & 무드를 하나 이상 선택하세요.";
  }
  if (step === 4) {
    if (!data.budgetRange) return "예산 범위를 선택하세요.";
    if (!data.license) return "저작권 라이선스를 선택하세요.";
  }
  return null;
}

export default function CustomRequestNewPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [data, setData] = useState<WizardData>(INITIAL);
  const [terms, setTerms] = useState({ privacy: false, service: false });
  const [error, setError] = useState("");
  const [isPending, startTransition] = useTransition();

  const next = () => {
    const err = validate(step, data);
    if (err) { setError(err); return; }
    setError("");
    setStep((s) => Math.min(s + 1, 5));
    window.scrollTo(0, 0);
  };

  const prev = () => {
    setError("");
    setStep((s) => Math.max(s - 1, 1));
    window.scrollTo(0, 0);
  };

  const handleSubmit = () => {
    if (!data.publicDescription.trim()) { setError("공개 의뢰 설명을 입력하세요."); return; }
    if (!terms.privacy || !terms.service) { setError("약관에 동의해주세요."); return; }
    setError("");
    startTransition(async () => {
      const result = await createCustomRequestAction({
        buyerId: "",
        brandName: data.brandName,
        industry: data.industry,
        websiteUrl: data.websiteUrl || undefined,
        contactName: data.contactName,
        contactEmail: data.contactEmail,
        contactPhone: data.contactPhone || undefined,
        title: data.title,
        purpose: data.purpose,
        platforms: data.platforms,
        category: data.category,
        videoLength: data.videoLength,
        videoRatio: data.videoRatio,
        deadline: data.deadline,
        videoStyle: data.videoStyle,
        tone: data.tone,
        mustInclude: data.mustInclude || undefined,
        mustExclude: data.mustExclude || undefined,
        referenceUrls: data.referenceUrls.filter((u) => u.trim()),
        creatorSize: data.creatorSize,
        creatorGender: data.creatorGender,
        creatorAge: data.creatorAge,
        deliveryCount: data.deliveryCount,
        license: data.license,
        exclusiveRights: data.exclusiveRights,
        budgetRange: data.budgetRange,
        budgetAmount: data.budgetRange === "직접입력" && data.budgetAmount
          ? Number(data.budgetAmount) : undefined,
        publicDescription: data.publicDescription,
        detailDescription: data.detailDescription,
      });
      if (result?.error) setError(result.error);
    });
  };

  return (
    <section>
      <div className="max-w-2xl">
        {/* 헤더 */}
        <div className="ws-title mb-5 flex items-center gap-3">
          <Link aria-label="의뢰 내역으로" href="/buyer/custom-requests" className="text-gray-500 hover:text-gray-600">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </Link>
          <h1 className="text-xl font-bold text-gray-900">영상 제작 의뢰</h1>
        </div>

        {/* 진행 바 */}
        <div className="mb-6">
          <div className="mb-2 flex gap-2">
            {STEPS.map(({ num, label }) => (
              <div key={num} className="flex-1">
                <div className={`h-1 rounded-full transition-all ${step >= num ? "bg-accent-600" : "bg-gray-200"}`} />
                <p className={`mt-1 hidden text-center text-xs font-medium sm:block ${step === num ? "text-accent-600" : "text-gray-500"}`}>{label}</p>
              </div>
            ))}
          </div>
          <p className="text-right text-sm font-semibold text-accent-700">{step} / 5단계</p>
        </div>

        {/* 폼 카드 */}
        <div className="rounded-2xl bg-white border border-gray-100 shadow-sm p-6">
          <h2 className="mb-5 text-base font-bold text-gray-900">{STEPS[step - 1].label}</h2>

          {step === 1 && <Step1 data={data} setData={setData} />}
          {step === 2 && <Step2 data={data} setData={setData} />}
          {step === 3 && <Step3 data={data} setData={setData} />}
          {step === 4 && <Step4 data={data} setData={setData} />}
          {step === 5 && <Step5 data={data} setData={setData} terms={terms} setTerms={setTerms} />}

          {error && (
            <div className="mt-4 rounded-xl bg-red-50 border border-red-100 px-4 py-3 text-sm text-red-600">
              {error}
            </div>
          )}
        </div>

        {/* 네비게이션 버튼 */}
        <div className="mt-5 flex gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={prev}
              className="flex-1 rounded-xl border border-gray-200 bg-white py-3 text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
            >
              이전
            </button>
          ) : (
            <Link
              href="/buyer/custom-requests"
              className="flex-1 rounded-xl border border-gray-200 bg-white py-3 text-center text-sm font-semibold text-gray-600 hover:bg-gray-50 transition"
            >
              취소
            </Link>
          )}
          {step < 5 ? (
            <button
              type="button"
              onClick={next}
              className="flex-1 rounded-xl bg-accent-600 py-3 text-sm font-bold text-white hover:bg-accent-700 transition"
            >
              다음
            </button>
          ) : (
            <button
              type="button"
              onClick={handleSubmit}
              disabled={isPending}
              className="flex-1 rounded-xl bg-accent-600 py-3 text-sm font-bold text-white hover:bg-accent-700 transition disabled:opacity-60"
            >
              {isPending ? "제출 중..." : "의뢰 제출"}
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
